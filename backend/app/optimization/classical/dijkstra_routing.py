import networkx as nx
from typing import Dict, Any, List

class DijkstraRouter:
    """
    Classical Dijkstra dynamic shortest-path routing algorithm on traffic graph.
    """
    def __init__(self, graph: nx.DiGraph):
        self.graph = graph

    def find_route(self, source: str, target: str, weight_key: str = "cost") -> Dict[str, Any]:
        path = nx.dijkstra_path(self.graph, source, target, weight=weight_key)
        length = nx.dijkstra_path_length(self.graph, source, target, weight=weight_key)
        return {
            "path": path,
            "cost": round(length, 2),
            "num_edges": len(path) - 1
        }
