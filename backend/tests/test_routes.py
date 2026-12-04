import pytest
from app.optimization.explainable_route import ExplainableRouteEngine

def test_explainable_route_engine():
    rec = {
        "selected_path": ["A", "D", "E", "F"],
        "total_cost": 70.0,
        "estimated_travel_time_sec": 70.0,
        "distance_km": 3.6,
        "congestion_level": "LOW"
    }
    candidates = [
        rec,
        {
            "selected_path": ["A", "B", "C", "F"],
            "total_cost": 219.0,
            "estimated_travel_time_sec": 219.0,
            "distance_km": 4.0,
            "congestion_level": "HIGH"
        }
    ]
    
    explanation = ExplainableRouteEngine.generate_explanation(rec, candidates, "Classical & QAOA")
    assert "explanation_summary" in explanation
    assert "selected_route" in explanation
    assert explanation["selected_route"] == "A -> D -> E -> F"
    assert "lower overall traffic cost" in explanation["explanation_summary"]
