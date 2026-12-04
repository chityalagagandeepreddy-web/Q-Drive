import os
from fastapi import APIRouter, HTTPException
from app.schemas.vision_schema import VisionAnalysisResponse
from app.vision.analyzer import TrafficVisionAnalyzer
from app.services.demo_service import DemoService
from app.core.config import settings

router = APIRouter()
analyzer = TrafficVisionAnalyzer()

@router.post("/image", response_model=VisionAnalysisResponse)
async def analyze_image(file_id: str = None, filepath: str = None):
    try:
        target_path = None
        if filepath and os.path.exists(filepath):
            target_path = filepath
        elif file_id:
            # Look up file by file_id in upload directory
            for f in os.listdir(settings.UPLOAD_DIR):
                if f.startswith(file_id):
                    target_path = os.path.join(settings.UPLOAD_DIR, f)
                    break
        
        if not target_path or not os.path.exists(target_path):
            # Fallback to sample image if file not found
            sample_img = os.path.join(settings.SAMPLE_DIR, "sample_traffic.jpg")
            if not os.path.exists(sample_img):
                # Return preset demo response
                return DemoService.get_sample_vision_analysis()
            target_path = sample_img

        res = analyzer.process_image(target_path)
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Image vision analysis failed: {str(e)}")

@router.post("/video", response_model=VisionAnalysisResponse)
async def analyze_video(file_id: str = None, filepath: str = None):
    try:
        target_path = None
        if filepath and os.path.exists(filepath):
            target_path = filepath
        elif file_id:
            for f in os.listdir(settings.UPLOAD_DIR):
                if f.startswith(file_id):
                    target_path = os.path.join(settings.UPLOAD_DIR, f)
                    break
        
        if not target_path or not os.path.exists(target_path):
            sample_video = os.path.join(settings.SAMPLE_DIR, "sample_traffic.mp4")
            if not os.path.exists(sample_video):
                return DemoService.get_sample_vision_analysis()
            target_path = sample_video

        res = analyzer.process_video(target_path)
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Video tracking analysis failed: {str(e)}")

@router.get("/{analysis_id}", response_model=VisionAnalysisResponse)
async def get_analysis_by_id(analysis_id: str):
    res = DemoService.get_sample_vision_analysis()
    res.analysis_id = analysis_id
    return res
