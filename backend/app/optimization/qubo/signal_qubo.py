import numpy as np
from typing import Dict, List, Tuple, Any

class SignalQUBOFormulator:
    """
    Constructs QUBO Matrix Q (x^T Q x + c^T x) for Traffic Signal Allocation.
    Encodes discrete green time selection per phase into binary decision vector x.
    """
    def __init__(self, target_cycle_time: float = 120.0, yellow_time: float = 8.0, lambda1: float = 100.0, lambda2: float = 10.0):
        self.target_cycle_time = target_cycle_time
        self.yellow_time = yellow_time
        self.lambda1 = lambda1  # Penalty for violating one-hot constraint per phase
        self.lambda2 = lambda2  # Penalty for violating total cycle time constraint

    def build_qubo_matrix(self, phases: List[Dict[str, Any]], green_options: List[int] = [15, 25, 35, 45]) -> Tuple[np.ndarray, List[Tuple[int, int]]]:
        num_phases = len(phases)
        num_options = len(green_options)
        num_vars = num_phases * num_options

        Q = np.zeros((num_vars, num_vars), dtype=float)
        var_mapping = []  # Index -> (phase_idx, option_idx)

        for p in range(num_phases):
            for o in range(num_options):
                var_mapping.append((p, o))

        # 1. Objective Cost Term (Diagonal of Q)
        for idx, (p_idx, o_idx) in enumerate(var_mapping):
            g_t = green_options[o_idx]
            phase = phases[p_idx]
            queue = phase.get("queue_meters", 10.0)
            flow = max(1.0, phase.get("flow_rate", 20.0))
            
            delay = (queue * (self.target_cycle_time - g_t)) + (queue ** 2 / (2.0 * flow * (g_t / 10.0)))
            Q[idx, idx] += delay

        # 2. One-hot Constraint per Phase: lambda1 * (sum_t x_{p,t} - 1)^2
        # = lambda1 * ( sum_t x_{p,t}^2 + 2 sum_{t1<t2} x_{p,t1} x_{p,t2} - 2 sum_t x_{p,t} + 1 )
        for p_idx in range(num_phases):
            phase_var_indices = [idx for idx, (p, o) in enumerate(var_mapping) if p == p_idx]
            
            for i in phase_var_indices:
                Q[i, i] += self.lambda1 * (-1.0)  # -lambda1 on linear terms
                for j in phase_var_indices:
                    if i < j:
                        Q[i, j] += 2.0 * self.lambda1

        # 3. Cycle Time Constraint: lambda2 * (sum_{p,o} g_o x_{p,o} - (C_target - Y))^2
        target_green_sum = self.target_cycle_time - self.yellow_time
        for i, (p1, o1) in enumerate(var_mapping):
            g1 = green_options[o1]
            # Linear penalty component: g1^2 - 2 * g1 * target_green_sum
            Q[i, i] += self.lambda2 * (g1 ** 2 - 2.0 * g1 * target_green_sum)
            
            for j, (p2, o2) in enumerate(var_mapping):
                if i < j:
                    g2 = green_options[o2]
                    Q[i, j] += 2.0 * self.lambda2 * g1 * g2

        return Q, var_mapping

    def decode_solution(self, bitstring: str, var_mapping: List[Tuple[int, int]], green_options: List[int]) -> Dict[str, Any]:
        """Decodes binary bitstring (e.g. '10000100') back to green phase timing allocation."""
        timings = {}
        is_valid = True
        
        # Check one-hot per phase
        phase_counts = {}
        for idx, bit in enumerate(bitstring):
            if bit == '1':
                p_idx, o_idx = var_mapping[idx]
                phase_counts[p_idx] = phase_counts.get(p_idx, 0) + 1
                timings[f"phase_{p_idx+1}_green_sec"] = green_options[o_idx]

        num_phases = len(set(p for p, o in var_mapping))
        if len(phase_counts) != num_phases or any(cnt != 1 for cnt in phase_counts.values()):
            is_valid = False

        return {
            "timings": timings,
            "feasibility": is_valid
        }
