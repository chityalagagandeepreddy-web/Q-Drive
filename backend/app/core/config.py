import os
from dotenv import load_dotenv

_BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(_BASE_DIR, ".env"))

class Settings:
    PROJECT_NAME: str = "Q-DRIVE"
    TAGLINE: str = "Quantum-Enhanced Dynamic Traffic and Route Optimization Using Video-Based Vehicle Detection"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    
    # Base Directories
    BASE_DIR: str = _BASE_DIR
    IS_VERCEL: bool = bool(os.getenv("VERCEL"))
    DATA_DIR: str = os.path.abspath(os.path.join(BASE_DIR, "..", "data"))
    UPLOAD_DIR: str = "/tmp/qdrive_uploads" if IS_VERCEL else os.path.join(DATA_DIR, "uploads")
    PROCESSED_DIR: str = "/tmp/qdrive_processed" if IS_VERCEL else os.path.join(DATA_DIR, "processed")
    SAMPLE_DIR: str = os.path.join(DATA_DIR, "sample")
    EXPERIMENTS_DIR: str = "/tmp/qdrive_experiments" if IS_VERCEL else os.path.abspath(os.path.join(BASE_DIR, "..", "experiments"))
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "sqlite:////tmp/q_drive.db" if IS_VERCEL else f"sqlite:///{os.path.join(BASE_DIR, 'q_drive.db')}"
    )
    
    # External APIs
    GOOGLE_MAPS_API_KEY: str = os.getenv("GOOGLE_MAPS_API_KEY", "")
    TOMTOM_API_KEY: str = os.getenv("TOMTOM_API_KEY", "")
    
    # Defaults
    MAX_UPLOAD_SIZE_MB: int = 100
    DEFAULT_QAOA_SHOTS: int = 1024
    DEFAULT_QAOA_DEPTH: int = 2
    RANDOM_SEED: int = 42

settings = Settings()

# Ensure directories exist
for path in [settings.UPLOAD_DIR, settings.PROCESSED_DIR, settings.SAMPLE_DIR, settings.EXPERIMENTS_DIR]:
    os.makedirs(path, exist_ok=True)
