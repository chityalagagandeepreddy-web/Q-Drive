import uuid
from fastapi import APIRouter
from app.schemas.optimize_schema import OptimizationRequest, OptimizationComparisonResponse, ClassicalResult, QAOAResult
from app.optimization.classical.exact_solver import ExactSignalOptimizer
from app.optimization.qubo.signal_qubo import SignalQUBOFormulator
from app.optimization.quantum.qaoa_solver import QAOASolver
from app.api.endpoints.optimize import DEFAULT_PHASES

router = APIRouter()

@router.post("", response_model=OptimizationComparisonResponse)
async def compare_optimizers(req: OptimizationRequest):
    # 1. Classical Exact Optimization
    exact_solver = ExactSignalOptimizer()
    c_res = exact_solver.optimize(DEFAULT_PHASES)

    # 2. QAOA Optimization via QUBO
    qubo_builder = SignalQUBOFormulator()
    Q, var_mapping = qubo_builder.build_qubo_matrix(DEFAULT_PHASES, green_options=[15, 25, 35, 45])
    
    q_solver = QAOASolver(p_depth=req.qaoa_p_depth, shots=req.qaoa_shots)
    q_res = q_solver.solve_qubo(Q)
    decoded = qubo_builder.decode_solution(q_res["bitstring"], var_mapping, [15, 25, 35, 45])

    # Calculate Approximation Ratio: Classical_Min / QAOA_Val
    c_obj = max(1.0, c_res["objective_value"])
    q_obj = max(1.0, q_res["objective_value"])
    approx_ratio = round(min(1.0, c_obj / q_obj), 4)

    speedup_factor = round(q_res["runtime_ms"] / max(0.01, c_res["runtime_ms"]), 1)

    summary = (
        f"Experimental comparison completed: Classical solver completed in {c_res['runtime_ms']} ms with cost {c_res['objective_value']}. "
        f"QAOA (p={req.qaoa_p_depth}, {q_res['num_qubits']} qubits) completed in {q_res['runtime_ms']} ms with cost {q_res['objective_value']} "
        f"(Approximation Ratio: {approx_ratio * 100:.1f}%). "
        f"Classical optimization ran {speedup_factor}x faster in this local simulation."
    )

    return OptimizationComparisonResponse(
        run_id=str(uuid.uuid4()),
        problem_type="SIGNAL",
        classical=ClassicalResult(
            objective_value=c_res["objective_value"],
            runtime_ms=c_res["runtime_ms"],
            feasibility=c_res["feasibility"],
            solution=c_res["solution"]
        ),
        qaoa=QAOAResult(
            objective_value=q_res["objective_value"],
            runtime_ms=q_res["runtime_ms"],
            feasibility=decoded["feasibility"],
            repaired=not decoded["feasibility"],
            circuit_depth=q_res["circuit_depth"],
            num_qubits=q_res["num_qubits"],
            shots=q_res["shots"],
            solution=decoded["timings"],
            bitstring=q_res["bitstring"]
        ),
        approximation_ratio=approx_ratio,
        recommendation={
            "signal_timings": decoded["timings"],
            "speedup_factor": speedup_factor,
            "solution_quality_pct": round(approx_ratio * 100, 2)
        },
        summary_message=summary
    )
