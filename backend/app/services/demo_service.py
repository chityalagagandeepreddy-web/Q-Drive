import json
import os
import uuid
from datetime import datetime
from app.core.config import settings
from app.schemas.vision_schema import VisionAnalysisResponse, VehicleCounts
from app.schemas.optimize_schema import OptimizationComparisonResponse, ClassicalResult, QAOAResult

class DemoService:
    @staticmethod
    def get_sample_vision_analysis() -> VisionAnalysisResponse:
        return VisionAnalysisResponse(
            analysis_id=str(uuid.uuid4()),
            filename="sample_traffic.mp4",
            media_type="VIDEO",
            vehicle_counts=VehicleCounts(
                total=42,
                cars=26,
                buses=4,
                trucks=3,
                motorcycles=7,
                bicycles=2,
                unknown=0
            ),
            density=0.68,
            flow_rate=36.5,
            avg_speed_kmh=28.4,
            queue_length_meters=42.0,
            congestion_level="HIGH",
            annotated_media_url="/api/media/sample_traffic_annotated.jpg",
            time_series_data=[
                {"timestamp_sec": 0, "count": 12, "density": 0.35, "congestion": "LOW"},
                {"timestamp_sec": 5, "count": 22, "density": 0.48, "congestion": "MEDIUM"},
                {"timestamp_sec": 10, "count": 31, "density": 0.59, "congestion": "MEDIUM"},
                {"timestamp_sec": 15, "count": 38, "density": 0.65, "congestion": "HIGH"},
                {"timestamp_sec": 20, "count": 42, "density": 0.68, "congestion": "HIGH"}
            ],
            message="Demo media analysis extracted successfully"
        )

    @staticmethod
    def get_sample_comparison() -> OptimizationComparisonResponse:
        return OptimizationComparisonResponse(
            run_id=str(uuid.uuid4()),
            problem_type="SIGNAL",
            classical=ClassicalResult(
                objective_value=124.50,
                runtime_ms=1.85,
                feasibility=True,
                solution={"phase_1_sec": 45, "phase_2_sec": 25, "phase_3_sec": 30, "phase_4_sec": 20}
            ),
            qaoa=QAOAResult(
                objective_value=126.10,
                runtime_ms=312.40,
                feasibility=True,
                repaired=False,
                circuit_depth=14,
                num_qubits=8,
                shots=1024,
                solution={"phase_1_sec": 45, "phase_2_sec": 25, "phase_3_sec": 30, "phase_4_sec": 20},
                bitstring="01001001"
            ),
            approximation_ratio=0.9873,
            recommendation={
                "signal_timings": {
                    "North_South_Green": 45,
                    "North_South_Yellow": 4,
                    "East_West_Green": 25,
                    "East_West_Yellow": 4
                },
                "estimated_delay_reduction_pct": 24.6,
                "note": "QAOA achieved competitive timing allocation within 1.27% of classical optimum in 8-qubit simulation."
            },
            summary_message="Experimental benchmark completed: Classical optimizer was 168x faster, while QAOA achieved 98.7% solution quality on an 8-qubit instance."
        )
