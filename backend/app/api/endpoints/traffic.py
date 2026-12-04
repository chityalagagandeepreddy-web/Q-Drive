import json
import os
from fastapi import APIRouter, HTTPException
from app.core.config import settings
from app.schemas.traffic_schema import TrafficNetworkModel

router = APIRouter()

@router.get("/network/default", response_model=TrafficNetworkModel)
async def get_default_network():
    network_file = os.path.join(settings.SAMPLE_DIR, "sample_network.json")
    if not os.path.exists(network_file):
        raise HTTPException(status_code=404, detail="Default network schema file not found")
    with open(network_file, "r") as f:
        data = json.load(f)
    return data

@router.post("/network", response_model=TrafficNetworkModel)
async def create_custom_network(network: TrafficNetworkModel):
    return network
