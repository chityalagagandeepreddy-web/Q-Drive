from typing import List, Dict, Any, Optional
from pydantic import BaseModel

class NodeModel(BaseModel):
    id: str
    label: str
    x: Optional[float] = 0.0
    y: Optional[float] = 0.0

class EdgeModel(BaseModel):
    id: str
    source: str
    target: str
    distance_km: float
    capacity_vph: float = 1000.0
    current_vehicle_count: int = 0
    density: float = 0.0
    flow_rate: float = 0.0
    congestion_level: str = "LOW"
    queue_meters: float = 0.0
    estimated_delay_sec: float = 0.0

class TrafficNetworkModel(BaseModel):
    network_id: str
    name: str
    nodes: List[NodeModel]
    edges: List[EdgeModel]


class UnifiedTrafficObservation(BaseModel):
    """
    Common traffic observation schema shared across Method A (Photo/Video YOLO)
    and Method B (Automatic GPS + TomTom Flow API) while preserving provenance.
    """
    source_method: str  # "VISION_YOLO" | "GPS_TOMTOM"
    data_source: str
    observed_at: str
    road_name: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    traffic_condition: str = "UNAVAILABLE"  # LOW | MODERATE | HIGH | SEVERE | UNAVAILABLE
    # Speed & delay fields (Method B / GPS TomTom)
    current_speed_kmh: Optional[float] = None
    free_flow_speed_kmh: Optional[float] = None
    congestion_percentage: Optional[float] = None
    estimated_delay_sec: Optional[float] = None
    confidence: Optional[float] = None
    road_closure: Optional[bool] = None
    # Physical count fields (Method A / YOLO Vision only)
    vehicle_count: Optional[int] = None
    flow_rate_vph: Optional[float] = None
    queue_length_meters: Optional[float] = None
