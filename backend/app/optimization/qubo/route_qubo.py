import numpy as np
import networkx as nx
from typing import Dict, List, Tuple, Any

class RouteQUBOFormulator:
    """
    Formulates Dynamic Shortest Path Routing into QUBO matrix.
    Binary variable y_e = 1 if edge e is selected in path, 0 otherwise.
    """
    def __init__(self, lambda_flow: float = 500.0):
        self.lambda_flow = lambda_flow  # Penalty weight for violating flow conservation

    def build_qubo_matrix(self, graph: nx.DiGraph, source: str, target: str) -> Tuple[np.ndarray, List[Tuple[str, str]]]:
        edges = list(graph.edges())
        num_edges = len(edges)

        Q = np.zeros((num_edges, num_edges), dtype=float)

        # 1. Linear Objective Cost: sum_e cost(e) * y_e
        for i, (u, v) in enumerate(edges):
            weight = graph[u][v].get("cost", 1.0)
            Q[i, i] += weight

        # 2. Flow Conservation Penalty per Node:
        # sum_{e out} y_e - sum_{e in} y_e = b_v
        # where b_s = 1, b_t = -1, b_v = 0
        nodes = list(graph.nodes())
        for node in nodes:
            b_v = 0.0
            if node == source: b_v = 1.0
            elif node == target: b_v = -1.0

            # Find incident edge indices
            out_indices = [i for i, (u, v) in enumerate(edges) if u == node]
            in_indices = [i for i, (u, v) in enumerate(edges) if v == node]

            # ( sum_{i in out} y_i - sum_{j in in} y_j - b_v )^2
            # Diagonal terms
            for i in out_indices:
                Q[i, i] += self.lambda_flow * (1.0 - 2.0 * b_v)
            for j in in_indices:
                Q[j, j] += self.lambda_flow * (1.0 + 2.0 * b_v)

            # Off-diagonal cross terms
            for i in out_indices:
                for j in out_indices:
                    if i < j: Q[i, j] += 2.0 * self.lambda_flow
            for i in in_indices:
                for j in in_indices:
                    if i < j: Q[i, j] += 2.0 * self.lambda_flow
            for i in out_indices:
                for j in in_indices:
                    min_idx, max_idx = min(i, j), max(i, j)
                    Q[min_idx, max_idx] -= 2.0 * self.lambda_flow

        return Q, edges

    def decode_path(self, bitstring: str, edges: List[Tuple[str, str]], source: str, target: str) -> Dict[str, Any]:
        selected_edges = [edges[i] for i, b in enumerate(bitstring) if b == '1']
        
        # Build path from selected edges
        curr = source
        path = [curr]
        visited = set()
        is_valid = True

        for _ in range(len(selected_edges) + 1):
            next_edge = [e for e in selected_edges if e[0] == curr and e[1] not in visited]
            if not next_edge:
                break
            curr = next_edge[0][1]
            path.append(curr)
            visited.add(curr)
            if curr == target:
                break

        if path[0] != source or path[-1] != target:
            is_valid = False

        return {
            "selected_path": path,
            "feasibility": is_valid
        }
