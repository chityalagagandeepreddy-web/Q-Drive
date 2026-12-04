import itertools
import time
from typing import Dict, Any, List

class ExactSignalOptimizer:
    """
    Classical Brute Force / Exact Solver for Traffic Signal Allocation.
    Evaluates all discrete green time combinations to find global optimum.
    """
    def __init__(self, target_cycle_time: float = 120.0, yellow_time: float = 8.0):
        self.target_cycle_time = target_cycle_time
        self.yellow_time = yellow_time

    def optimize(self, phases: List[Dict[str, Any]], green_options: List[int] = [15, 25, 35, 45, 60]) -> Dict[str, Any]:
        start_time = time.perf_counter()
        
        num_phases = len(phases)
        best_cost = float("inf")
        best_assignment = None

        # Generate all combinations of green time allocations across phases
        all_combinations = list(itertools.product(green_options, repeat=num_phases))

        for combo in all_combinations:
            total_green = sum(combo)
            cycle_diff = abs((total_green + self.yellow_time) - self.target_cycle_time)
            
            # Constraint penalty if total cycle time strays from target
            penalty = 50.0 * (cycle_diff ** 2)

            # Calculate total traffic delay cost
            cost = 0.0
            for idx, phase in enumerate(phases):
                g_t = combo[idx]
                queue = phase.get("queue_meters", 10.0)
                flow = max(1.0, phase.get("flow_rate", 20.0))
                
                delay = (queue * (self.target_cycle_time - g_t)) + (queue ** 2 / (2.0 * flow * (g_t / 10.0)))
                cost += delay

            total_cost = cost + penalty

            if total_cost < best_cost:
                best_cost = total_cost
                best_assignment = {f"phase_{i+1}_green_sec": combo[i] for i in range(num_phases)}

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0

        return {
            "objective_value": round(best_cost, 2),
            "runtime_ms": round(elapsed_ms, 2),
            "feasibility": True,
            "solution": best_assignment
        }
