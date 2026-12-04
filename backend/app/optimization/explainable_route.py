from typing import Dict, List, Any

class ExplainableRouteEngine:
    """
    Generates deterministic, data-driven mathematical explanations for recommended routes.
    Compares candidate routes based on calculated metrics (Cost, Distance, Congestion, Delay).
    """
    @staticmethod
    def generate_explanation(
        recommended_route: Dict[str, Any],
        candidate_routes: List[Dict[str, Any]],
        algorithm: str = "Classical & QAOA"
    ) -> Dict[str, Any]:
        
        path_nodes = recommended_route.get("selected_path", [])
        opt_cost = recommended_route.get("total_cost", 0.0)
        opt_time = recommended_route.get("estimated_travel_time_sec", 0.0)
        opt_dist = recommended_route.get("distance_km", 0.0)
        opt_congestion = recommended_route.get("congestion_level", "UNAVAILABLE")
        cost_breakdown = recommended_route.get("cost_breakdown") or {
            "distance_contribution": None,
            "travel_time_contribution": None,
            "congestion_contribution": None,
            "waiting_delay_contribution": None,
            "total_normalized_cost": opt_cost,
        }

        # Find best alternative candidate route
        alt_routes = [r for r in candidate_routes if r.get("selected_path") != path_nodes]
        
        if not alt_routes:
            explanation_text = (
                f"Route {' -> '.join(path_nodes) if path_nodes else 'Primary'} was selected as the optimal available path. "
                f"Its distance ({opt_dist:.2f} km), estimated travel time ({round(opt_time / 60)} min), and available traffic conditions "
                f"yielded a normalized route cost of {opt_cost}."
            )
            return {
                "selected_route": " -> ".join(path_nodes) if path_nodes else "Primary Route",
                "total_cost": opt_cost,
                "cost_breakdown": cost_breakdown,
                "travel_time_sec": opt_time,
                "distance_km": opt_dist,
                "congestion_level": opt_congestion,
                "time_savings_sec": 0.0,
                "explanation_summary": explanation_text,
                "tradeoff_analysis": "No alternative candidate routes were returned for comparison.",
                "algorithm_used": algorithm
            }

        alt_route = alt_routes[0]
        alt_nodes = alt_route.get("selected_path", [])
        alt_cost = alt_route.get("total_cost", opt_cost)
        alt_time = alt_route.get("estimated_travel_time_sec", opt_time)
        alt_dist = alt_route.get("distance_km", opt_dist)

        delta_cost = round(alt_cost - opt_cost, 4)
        delta_time = round(alt_time - opt_time, 1)
        delta_dist = round(alt_dist - opt_dist, 2)

        # Build data-driven explanation text
        reasons = []

        if delta_cost > 0:
            reasons.append(f"achieved a {delta_cost:.3f} lower normalized route cost than {alt_route.get('name', 'the alternative')}")
        
        if delta_time > 0:
            reasons.append(f"saves approximately {round(delta_time)} seconds in estimated travel time")
            
        if delta_dist > 0:
            reasons.append(f"is {delta_dist} km shorter in total distance")
        elif delta_dist < 0:
            reasons.append(f"avoids higher traffic cost despite being {abs(delta_dist)} km longer")

        if not reasons:
            reasons.append("produced the lowest combined distance, travel time, and available traffic cost")

        explanation_summary = (
            "This route was recommended because " + ", and ".join(reasons) + "."
        )

        tradeoff_analysis = (
            f"Alternative ({alt_route.get('name') or ' -> '.join(alt_nodes)}) has a normalized route cost of {alt_cost} "
            f"({alt_dist:.2f} km, {round(alt_time / 60)} min) compared to {opt_cost} ({opt_dist:.2f} km, {round(opt_time / 60)} min) for the recommended route."
        )

        return {
            "selected_route": " -> ".join(path_nodes) if path_nodes else "Primary Route",
            "alternative_route": alt_route.get("name") or (" -> ".join(alt_nodes) if alt_nodes else "Alternative Route"),
            "total_cost": opt_cost,
            "cost_breakdown": cost_breakdown,
            "alternative_cost": alt_cost,
            "cost_savings": delta_cost,
            "time_savings_sec": max(0.0, delta_time),
            "explanation_summary": explanation_summary,
            "tradeoff_analysis": tradeoff_analysis,
            "algorithm_used": algorithm
        }
