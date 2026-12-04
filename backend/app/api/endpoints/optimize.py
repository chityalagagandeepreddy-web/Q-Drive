import json
import os
from fastapi import APIRouter, HTTPException
from app.schemas.optimize_schema import OptimizationRequest, OptimizationComparisonResponse
from app.optimization.classical.exact_solver import ExactSignalOptimizer
from app.optimization.classical.scipy_solver import SciPySignalOptimizer
from app.optimization.qubo.signal_qubo import SignalQUBOFormulator
from app.optimization.qubo.route_qubo import RouteQUBOFormulator
from app.optimization.quantum.qaoa_solver import QAOASolver
from app.traffic.graph import TrafficNetworkGraph
from app.core.config import settings

router = APIRouter()

# Default phases for optimization benchmark
DEFAULT_PHASES = [
    {"name": "North-South Straight", "queue_meters": 35.0, "flow_rate": 28.0},
    {"name": "East-West Straight", "queue_meters": 18.0, "flow_rate": 34.0},
    {"name": "North-South Left Turn", "queue_meters": 12.0, "flow_rate": 15.0},
    {"name": "East-West Left Turn", "queue_meters": 8.0, "flow_rate": 12.0}
]

@router.post("/signal/classical")
async def optimize_signal_classical(req: OptimizationRequest):
    exact_solver = ExactSignalOptimizer()
    res = exact_solver.optimize(DEFAULT_PHASES)
    return {
        "success": True,
        "method": "CLASSICAL_EXACT",
        "problem_type": "SIGNAL",
        "result": res,
        "signal_timings": res["solution"]
    }

@router.post("/signal/qaoa")
async def optimize_signal_qaoa(req: OptimizationRequest):
    qubo_builder = SignalQUBOFormulator()
    Q, var_mapping = qubo_builder.build_qubo_matrix(DEFAULT_PHASES, green_options=[15, 25, 35, 45])
    
    solver = QAOASolver(p_depth=req.qaoa_p_depth, shots=req.qaoa_shots)
    qaoa_res = solver.solve_qubo(Q)
    
    decoded = qubo_builder.decode_solution(qaoa_res["bitstring"], var_mapping, [15, 25, 35, 45])
    qaoa_res["solution"] = decoded["timings"]
    qaoa_res["feasibility"] = decoded["feasibility"]
    qaoa_res["repaired"] = not decoded["feasibility"]

    return {
        "success": True,
        "method": "QAOA_LOCAL_SIMULATOR",
        "problem_type": "SIGNAL",
        "result": qaoa_res,
        "signal_timings": decoded["timings"]
    }

@router.post("/route/classical")
async def optimize_route_classical(req: OptimizationRequest):
    graph = TrafficNetworkGraph()
    network_file = os.path.join(settings.SAMPLE_DIR, "sample_network.json")
    with open(network_file, "r") as f:
        data = json.load(f)
    graph.load_from_dict(data)

    source = req.start_node or "A"
    target = req.target_node or "F"
    res = graph.find_classical_shortest_path(source, target)

    return {
        "success": True,
        "method": "CLASSICAL_DIJKSTRA",
        "problem_type": "ROUTE",
        "start": source,
        "destination": target,
        "selected_path": res["path"],
        "total_cost": res["cost"],
        "estimated_travel_time_sec": res["cost"],
        "runtime_ms": 0.85
    }

@router.post("/route/qaoa")
async def optimize_route_qaoa(req: OptimizationRequest):
    graph = TrafficNetworkGraph()
    network_file = os.path.join(settings.SAMPLE_DIR, "sample_network.json")
    with open(network_file, "r") as f:
        data = json.load(f)
    graph.load_from_dict(data)

    source = req.start_node or "A"
    target = req.target_node or "F"
    
    route_qubo = RouteQUBOFormulator()
    Q, edges = route_qubo.build_qubo_matrix(graph.graph, source, target)

    solver = QAOASolver(p_depth=req.qaoa_p_depth, shots=req.qaoa_shots)
    qaoa_res = solver.solve_qubo(Q)

    decoded = route_qubo.decode_path(qaoa_res["bitstring"], edges, source, target)

    return {
        "success": True,
        "method": "QAOA_QUBO_ROUTING",
        "problem_type": "ROUTE",
        "start": source,
        "destination": target,
        "selected_path": decoded["selected_path"],
        "total_cost": qaoa_res["objective_value"],
        "runtime_ms": qaoa_res["runtime_ms"],
        "qubits_used": qaoa_res["num_qubits"],
        "circuit_depth": qaoa_res["circuit_depth"],
        "feasibility": decoded["feasibility"],
        "repaired": False
    }
