from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.db_models import GpsTrafficObservationDB
from app.services.gps_traffic_service import GpsTrafficService

router = APIRouter()
gps_traffic_service = GpsTrafficService()


def _validate_coords(lat: float, lng: float) -> None:
    if not (-90.0 <= lat <= 90.0) or not (-180.0 <= lng <= 180.0):
        raise HTTPException(status_code=400, detail="Invalid GPS latitude or longitude coordinates.")


@router.get("/nearby-traffic")
async def get_nearby_gps_traffic(
    lat: float = Query(..., description="Current user GPS latitude"),
    lng: float = Query(..., description="Current user GPS longitude"),
    save_history: bool = Query(True, description="Save sampled live traffic observation to history"),
    db: Session = Depends(get_db),
):
    """
    Returns reverse-geocoded location name, real nearby roads, and live TomTom/Google
    traffic-aware analysis. Optionally saves a rate-limited observation when live data is valid.
    """
    _validate_coords(lat, lng)
    overview = await gps_traffic_service.get_gps_traffic_overview(lat=lat, lng=lng)

    pt = overview.get("primary_traffic") or {}
    if save_history and pt.get("traffic_data_available") and pt.get("road_name"):
        cutoff = datetime.utcnow() - timedelta(minutes=5)
        recent = (
            db.query(GpsTrafficObservationDB)
            .filter(
                GpsTrafficObservationDB.road_name == pt["road_name"],
                GpsTrafficObservationDB.observed_at >= cutoff,
            )
            .first()
        )
        if not recent:
            obs = GpsTrafficObservationDB(
                lat=round(lat, 5),
                lng=round(lng, 5),
                road_name=pt["road_name"],
                current_speed_kmh=pt.get("current_speed_kmh"),
                free_flow_speed_kmh=pt.get("free_flow_speed_kmh"),
                congestion_percentage=pt.get("congestion_percentage"),
                traffic_condition=pt.get("traffic_condition", "UNAVAILABLE"),
                data_source=pt.get("provider", "TomTom Traffic Flow API"),
                observed_at=datetime.utcnow(),
            )
            db.add(obs)
            db.commit()

    return overview


@router.get("/history")
async def get_gps_traffic_history(
    date: Optional[str] = Query(None, description="Optional YYYY-MM-DD date filter"),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Returns saved GPS traffic observations ordered newest-first, with optional date filtering."""
    q = db.query(GpsTrafficObservationDB)
    if date:
        try:
            day_start = datetime.strptime(date, "%Y-%m-%d")
            day_end = day_start + timedelta(days=1)
            q = q.filter(
                GpsTrafficObservationDB.observed_at >= day_start,
                GpsTrafficObservationDB.observed_at < day_end,
            )
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD.")

    rows = q.order_by(GpsTrafficObservationDB.observed_at.desc()).limit(limit).all()
    return {
        "count": len(rows),
        "observations": [
            {
                "id": r.id,
                "lat": r.lat,
                "lng": r.lng,
                "road_name": r.road_name,
                "current_speed_kmh": r.current_speed_kmh,
                "free_flow_speed_kmh": r.free_flow_speed_kmh,
                "congestion_percentage": r.congestion_percentage,
                "traffic_condition": r.traffic_condition,
                "data_source": r.data_source,
                "observed_at": r.observed_at.isoformat() + "Z",
            }
            for r in rows
        ],
    }


@router.get("/road-traffic")
async def get_specific_road_traffic(
    lat: float = Query(..., description="Current user GPS latitude"),
    lng: float = Query(..., description="Current user GPS longitude"),
    road_lat: float = Query(..., description="Target nearby road latitude"),
    road_lng: float = Query(..., description="Target nearby road longitude"),
    road_name: str = Query(..., description="Target nearby road name"),
):
    """Evaluates traffic-aware travel time and delay for a user-selected nearby road."""
    _validate_coords(lat, lng)
    _validate_coords(road_lat, road_lng)
    return await gps_traffic_service.analyze_road_traffic(
        lat=lat,
        lng=lng,
        road_lat=road_lat,
        road_lng=road_lng,
        road_name=road_name,
    )
