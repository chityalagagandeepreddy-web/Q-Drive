from fastapi import APIRouter
from app.api.endpoints import upload, vision, traffic, optimize, compare, demo, routes, gps

api_router = APIRouter()

api_router.include_router(upload.router, prefix="/upload", tags=["Upload"])
api_router.include_router(vision.router, prefix="/analyze", tags=["Computer Vision"])
api_router.include_router(traffic.router, prefix="/traffic", tags=["Traffic Network"])
api_router.include_router(routes.router, prefix="/routes", tags=["Map Routes & Explanations"])
api_router.include_router(gps.router, prefix="/gps", tags=["GPS Traffic Monitoring"])
api_router.include_router(optimize.router, prefix="/optimize", tags=["Optimization"])
api_router.include_router(compare.router, prefix="/compare", tags=["Comparison"])
api_router.include_router(demo.router, prefix="/demo", tags=["Demo Mode"])
