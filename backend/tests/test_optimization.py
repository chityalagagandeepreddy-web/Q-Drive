import numpy as np
import pytest
from app.optimization.classical.exact_solver import ExactSignalOptimizer
from app.optimization.classical.scipy_solver import SciPySignalOptimizer
from app.optimization.qubo.signal_qubo import SignalQUBOFormulator
from app.optimization.qubo.route_qubo import RouteQUBOFormulator
from app.optimization.quantum.qaoa_solver import QAOASolver
from app.traffic.graph import TrafficNetworkGraph

TEST_PHASES = [
    {"name": "Phase 1", "queue_meters": 20.0, "flow_rate": 25.0},
    {"name": "Phase 2", "queue_meters": 15.0, "flow_rate": 30.0}
]

def test_exact_signal_optimizer():
    solver = ExactSignalOptimizer()
    res = solver.optimize(TEST_PHASES, green_options=[20, 30, 40])
    assert res["feasibility"] == True
    assert res["objective_value"] > 0
    assert "phase_1_green_sec" in res["solution"]

def test_scipy_signal_optimizer():
    solver = SciPySignalOptimizer()
    res = solver.optimize(TEST_PHASES)
    assert res["objective_value"] > 0

def test_signal_qubo_formulator():
    formulator = SignalQUBOFormulator()
    Q, var_mapping = formulator.build_qubo_matrix(TEST_PHASES, green_options=[20, 30])
    assert Q.shape[0] == len(TEST_PHASES) * 2
    
    decoded = formulator.decode_solution("1001", var_mapping, [20, 30])
    assert decoded["feasibility"] == True

def test_qaoa_solver():
    Q = np.array([[2.0, -1.0], [-1.0, 3.0]])
    solver = QAOASolver(p_depth=1, shots=100)
    res = solver.solve_qubo(Q)
    assert "objective_value" in res
    assert len(res["bitstring"]) == 2

def test_traffic_graph_routing():
    graph = TrafficNetworkGraph()
    data = {
        "nodes": [{"id": "A"}, {"id": "B"}, {"id": "C"}],
        "edges": [
            {"id": "e1", "source": "A", "target": "B", "distance_km": 1.0},
            {"id": "e2", "source": "B", "target": "C", "distance_km": 2.0}
        ]
    }
    graph.load_from_dict(data)
    res = graph.find_classical_shortest_path("A", "C")
    assert res["path"] == ["A", "B", "C"]
