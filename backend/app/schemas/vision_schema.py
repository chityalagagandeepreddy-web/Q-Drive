from typing import Optional, Dict, List, Any
from pydantic import BaseModel, Field

class VehicleCounts(BaseModel):
    total: int = 0
    cars: int = 0
    buses: int = 0
    trucks: int = 0
    motorcycles: int = 0
    bicycles: int = 0
    unknown: int = 0

class VisionAnalysisResponse(BaseModel):
    analysis_id: str
    filename: str
    media_type: str
    vehicle_counts: VehicleCounts
    density: float
    flow_rate: float
    avg_speed_kmh: float
    queue_length_meters: float
    estimated_crossing_time_sec: Optional[float] = None
    congestion_level: str  # LOW, MEDIUM, HIGH, SEVERE
    annotated_media_url: Optional[str] = None
    video_url: Optional[str] = None
    detections: Optional[List[Dict[str, Any]]] = None
    time_series_data: Optional[List[Dict[str, Any]]] = None
    message: str = "Analysis completed successfully"
