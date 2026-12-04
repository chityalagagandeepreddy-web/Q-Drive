import numpy as np
from typing import Tuple, List, Dict, Any

class QAOACircuitBuilder:
    """
    Converts QUBO matrix Q to Ising Hamiltonian and constructs QAOA parameterized circuits.
    x_i in {0, 1} -> (1 - Z_i)/2
    """
    def __init__(self, p_depth: int = 2):
        self.p_depth = p_depth

    def qubo_to_ising(self, Q: np.ndarray) -> Tuple[np.ndarray, np.ndarray, float]:
        """
        Converts QUBO Q matrix into Ising h vector (linear Z coeffs), J matrix (quadratic Z_i Z_j coeffs), and offset.
        Q(x) = x^T Q x
        Substitute x_i = (1 - Z_i)/2:
        x_i x_j = (1 - Z_i - Z_j + Z_i Z_j)/4
        """
        n = Q.shape[0]
        h = np.zeros(n, dtype=float)
        J = np.zeros((n, n), dtype=float)
        offset = 0.0

        for i in range(n):
            # Diagonal Q_ii * x_i = Q_ii * (1 - Z_i)/2 = Q_ii/2 - Q_ii/2 * Z_i
            h[i] -= Q[i, i] / 2.0
            offset += Q[i, i] / 2.0

            for j in range(i + 1, n):
                q_val = Q[i, j] + Q[j, i]
                if abs(q_val) > 1e-9:
                    J[i, j] += q_val / 4.0
                    h[i] -= q_val / 4.0
                    h[j] -= q_val / 4.0
                    offset += q_val / 4.0

        return h, J, offset

    def build_qaoa_circuit(self, num_qubits: int, gamma: List[float], beta: List[float], h: np.ndarray, J: np.ndarray):
        """Builds Qiskit QuantumCircuit for QAOA depth p."""
        try:
            from qiskit import QuantumCircuit
            qc = QuantumCircuit(num_qubits)
            
            # Initial state: Equal superposition |+>^n
            qc.h(range(num_qubits))

            p = len(gamma)
            for i in range(p):
                g = gamma[i]
                b = beta[i]

                # 1. Cost Unitary e^(-i gamma H_C)
                # Single-qubit Z rotations
                for q in range(num_qubits):
                    if abs(h[q]) > 1e-9:
                        qc.rz(2.0 * g * h[q], q)

                # Two-qubit ZZ interactions
                for q1 in range(num_qubits):
                    for q2 in range(q1 + 1, num_qubits):
                        if abs(J[q1, q2]) > 1e-9:
                            qc.rzz(2.0 * g * J[q1, q2], q1, q2)

                # 2. Mixer Unitary e^(-i beta H_B)
                for q in range(num_qubits):
                    qc.rx(2.0 * b, q)

            qc.measure_all()
            return qc
        except ImportError:
            return None
