import time
import numpy as np
from scipy.optimize import minimize
from typing import Dict, Any, List

class SciPySignalOptimizer:
    """
    Classical SciPy continuous optimization baseline for traffic signal timing.
    """
    def __init__(self, target_cycle_time: float = 120.0, yellow_time: float = 8.0):
        self.target_cycle_time = target_cycle_time
        self.yellow_time = yellow_time

    def optimize(self, phases: List[Dict[str, Any]]) -> Dict[str, Any]:
        start_time = time.perf_counter()
        num_phases = len(phases)

        def objective(x):
            cost = 0.0
            for idx, phase in enumerate(phases):
                g_t = x[idx]
                queue = phase.get("queue_meters", 10.0)
                flow = max(1.0, phase.get("flow_rate", 20.0))
                delay = (queue * (self.target_cycle_time - g_t)) + (queue ** 2 / (2.0 * flow * (g_t / 10.0)))
                cost += delay
            return cost

        # Constraint: sum of green times + yellow = target_cycle_time
        constraints = ({
            'type': 'eq',
            'fun': lambda x: sum(x) + self.yellow_time - self.target_cycle_time
        })

        # Bounds: Green time between 15s and 60s per phase
        bounds = [(15.0, 60.0) for _ in range(num_phases)]
        initial_guess = [self.target_cycle_time / num_phases for _ in range(num_phases)]

        res = minimize(objective, initial_guess, method='SLSQP', bounds=bounds, constraints=constraints)

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0

        timings = {f"phase_{i+1}_green_sec": round(float(res.x[i]), 1) for i in range(num_phases)}

        return {
            "objective_value": round(float(res.fun), 2),
            "runtime_ms": round(elapsed_ms, 2),
            "feasibility": res.success,
            "solution": timings
        }
