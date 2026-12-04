import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, JSON
from app.core.database import Base

class AnalysisRecordDB(Base):
    __tablename__ = "analysis_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    filename = Column(String(255), nullable=False)
    media_type = Column(String(10), nullable=False)  # "IMAGE" or "VIDEO"
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    processed_at = Column(DateTime, default=datetime.utcnow)
    
    total_vehicles = Column(Integer, default=0)
    car_count = Column(Integer, default=0)
    bus_count = Column(Integer, default=0)
    truck_count = Column(Integer, default=0)
    motorcycle_count = Column(Integer, default=0)
    bicycle_count = Column(Integer, default=0)
    
    density = Column(Float, default=0.0)
    flow_rate = Column(Float, default=0.0)
    avg_speed = Column(Float, default=0.0)
    queue_length = Column(Float, default=0.0)
    congestion_level = Column(String(20), default="LOW")  # LOW, MEDIUM, HIGH, SEVERE
    
    annotated_path = Column(String(500), nullable=True)
    time_series_data = Column(JSON, nullable=True)


class OptimizationRunDB(Base):
    __tablename__ = "optimization_runs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    analysis_id = Column(String(36), nullable=True)
    problem_type = Column(String(20), nullable=False)  # "SIGNAL" or "ROUTE"
    created_at = Column(DateTime, default=datetime.utcnow)
    
    classical_objective = Column(Float, nullable=True)
    classical_runtime_ms = Column(Float, nullable=True)
    classical_solution = Column(JSON, nullable=True)
    
    qaoa_objective = Column(Float, nullable=True)
    qaoa_runtime_ms = Column(Float, nullable=True)
    qaoa_solution = Column(JSON, nullable=True)
    
    qaoa_p_depth = Column(Integer, default=2)
    qaoa_shots = Column(Integer, default=1024)
    num_qubits = Column(Integer, default=4)
    
    feasibility_valid = Column(Boolean, default=True)
    repaired = Column(Boolean, default=False)
    metrics_comparison = Column(JSON, nullable=True)


class GpsTrafficObservationDB(Base):
    __tablename__ = "gps_traffic_observations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    road_name = Column(String(255), nullable=False)
    current_speed_kmh = Column(Float, nullable=True)
    free_flow_speed_kmh = Column(Float, nullable=True)
    congestion_percentage = Column(Float, nullable=True)
    traffic_condition = Column(String(20), default="UNAVAILABLE")
    data_source = Column(String(100), nullable=False)
    observed_at = Column(DateTime, default=datetime.utcnow, index=True)
