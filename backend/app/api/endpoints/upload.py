import os
import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException, status
from app.core.config import settings

router = APIRouter()

ALLOWED_IMAGE_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif",
    ".tiff", ".tif", ".jfif", ".avif", ".heic", ".heif", ".ico"
}
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm", ".m4v", ".wmv"}
ALLOWED_EXTENSIONS = ALLOWED_IMAGE_EXTENSIONS | ALLOWED_VIDEO_EXTENSIONS

@router.post("")
async def upload_media(file: UploadFile = File(...)):
    filename = file.filename or "upload"
    ext = os.path.splitext(filename)[1].lower()
    content_type = (file.content_type or "").lower()
    is_image_mime = content_type.startswith("image/")
    is_video_mime = content_type.startswith("video/")

    if ext not in ALLOWED_EXTENSIONS and not (is_image_mime or is_video_mime):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed extensions: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )
    
    file_id = str(uuid.uuid4())
    save_name = f"{file_id}_{filename}"
    save_path = os.path.join(settings.UPLOAD_DIR, save_name)
    
    try:
        content = await file.read()
        file_size_mb = len(content) / (1024 * 1024)
        
        if file_size_mb > settings.MAX_UPLOAD_SIZE_MB:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File size ({file_size_mb:.1f} MB) exceeds max allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB"
            )
            
        with open(save_path, "wb") as f:
            f.write(content)
            
        media_type = "VIDEO" if (ext in ALLOWED_VIDEO_EXTENSIONS or is_video_mime) else "IMAGE"
        
        return {
            "success": True,
            "file_id": file_id,
            "filename": filename,
            "save_path": save_path,
            "media_type": media_type,
            "size_mb": round(file_size_mb, 2),
            "message": "File uploaded successfully"
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process upload: {str(e)}"
        )
