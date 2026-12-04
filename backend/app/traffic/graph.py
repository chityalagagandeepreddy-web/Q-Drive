import networkx as nx
from typing import Dict, List, Any, Optional

class TrafficNetworkGraph:
    def __init__(self):
        self.graph = nx.DiGraph()

    def load_from_dict(self, data: Dict[str, Any]):
        self.graph.clear()
        for node in data.get("nodes", []):
            self.graph.add_node(node["id"], label=node.get("label", node["id"]), x=node.get("x", 0), y=node.get("y", 0))

        for edge in data.get("edges", []):
            cost = self._calculate_edge_cost(edge)
            self.graph.add_edge(
                edge["source"],
                edge["target"],
                id=edge["id"],
                distance_km=edge.get("distance_km", 1.0),
                capacity_vph=edge.get("capacity_vph", 1000.0),
                current_vehicle_count=edge.get("current_vehicle_count", 0),
                density=edge.get("density", 0.0),
                flow_rate=edge.get("flow_rate", 0.0),
                congestion_level=edge.get("congestion_level", "LOW"),
                queue_meters=edge.get("queue_meters", 0.0),
                cost=cost
            )

    def _calculate_edge_cost(self, edge: Dict[str, Any]) -> float:
        """
        Dynamic Edge Cost Formula:
        Cost = Distance + alpha * Congestion_Penalty + beta * (Queue / Capacity_Factor)
        """
        dist = edge.get("distance_km", 1.0)
        density = edge.get("density", 0.0)
        queue = edge.get("queue_meters", 0.0)
        
        # Penalties based on congestion
        congestion_mult = 1.0
        c_level = edge.get("congestion_level", "LOW")
        if c_level == "MEDIUM": congestion_mult = 1.5
        elif c_level == "HIGH": congestion_mult = 2.5
        elif c_level == "SEVERE": congestion_mult = 4.0

        cost = (dist * 10.0) * (1.0 + 2.0 * density) * congestion_mult + (queue * 0.5)
        return round(cost, 2)

    def find_classical_shortest_path(self, source: str, target: str) -> Dict[str, Any]:
        """Finds dynamic shortest path using Dijkstra's algorithm."""
        if not self.graph.has_node(source) or not self.graph.has_node(target):
            raise ValueError(f"Source ({source}) or Target ({target}) node not in traffic graph.")

        path = nx.dijkstra_path(self.graph, source, target, weight="cost")
        length = nx.dijkstra_path_length(self.graph, source, target, weight="cost")

        return {
            "path": path,
            "cost": length,
            "edges_traversed": len(path) - 1
        }
