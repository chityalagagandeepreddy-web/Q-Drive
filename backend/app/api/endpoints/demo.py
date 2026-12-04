from fastapi import APIRouter
from app.services.demo_service import DemoService

router = APIRouter()

@router.get("/run")
async def run_full_demo():
    vision_res = DemoService.get_sample_vision_analysis()
    comparison_res = DemoService.get_sample_comparison()
    
    return {
        "status": "SUCCESS",
        "demo_mode": True,
        "message": "Full Q-DRIVE pipeline executed successfully in DEMO mode.",
        "vision_analysis": vision_res,
        "traffic_state": {
            "intersection": "Main St & 5th Ave",
            "total_observed_vehicles": vision_res.vehicle_counts.total,
            "density": vision_res.density,
            "congestion": vision_res.congestion_level
        },
        "optimization_comparison": comparison_res,
        "recommended_route": {
            "origin": "Node A",
            "destination": "Node F",
            "classical_route": ["A", "D", "E", "F"],
            "qaoa_route": ["A", "D", "E", "F"],
            "route_cost": 70.0,
            "recommendation_summary": "Route via Nodes A -> D -> E -> F avoids high congestion link B -> C."
        }
    }
