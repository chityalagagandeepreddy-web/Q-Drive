import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_root():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["project"] == "Q-DRIVE"
    assert data["status"] == "ONLINE"

def test_get_default_network():
    response = client.get("/api/traffic/network/default")
    assert response.status_code == 200
    data = response.json()
    assert "network_id" in data
    assert len(data["nodes"]) == 6

def test_demo_run():
    response = client.get("/api/demo/run")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "SUCCESS"
    assert "vision_analysis" in data
    assert "optimization_comparison" in data
