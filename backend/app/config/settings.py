import os
from datetime import timedelta
from urllib.parse import quote_plus
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, ".."))
MINI_PROJECT_DIR = os.path.join(PROJECT_ROOT, "Mini project", "Mini project")
load_dotenv(os.path.join(BASE_DIR, ".env"))


def _resolve_backend_path(raw_path, default_rel, fallback_abs=None):
    path_val = raw_path or default_rel
    resolved = path_val if os.path.isabs(path_val) else os.path.abspath(os.path.join(BASE_DIR, path_val))
    if (not os.path.isfile(resolved) or os.path.getsize(resolved) == 0) and fallback_abs and os.path.isfile(fallback_abs):
        return fallback_abs
    return resolved


class Config:
    """Application configuration loaded from environment variables (MySQL only)."""

    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-in-production")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret-change-in-production")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=12)

    MYSQL_HOST = os.getenv("MYSQL_HOST", "localhost")
    MYSQL_PORT = int(os.getenv("MYSQL_PORT", "3306"))
    MYSQL_USER = os.getenv("MYSQL_USER", "root")
    MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
    MYSQL_DATABASE = os.getenv("MYSQL_DATABASE", "resourcetwin_db")

    SQLALCHEMY_DATABASE_URI = (
        f"mysql+pymysql://{quote_plus(MYSQL_USER)}:{quote_plus(MYSQL_PASSWORD)}"
        f"@{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DATABASE}?charset=utf8mb4"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 280,
        "connect_args": {"connect_timeout": 3},
    }

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    DATASETS_FOLDER = os.path.join(BASE_DIR, "datasets")
    UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
    REPORT_FOLDER = os.path.join(BASE_DIR, "reports")
    MINI_PROJECT_DIR = MINI_PROJECT_DIR
    MINI_PROJECT_DATASETS_DIR = os.path.join(MINI_PROJECT_DIR, "datasets")
    MINI_PROJECT_PROCESSED_DIR = os.path.join(MINI_PROJECT_DIR, "processed_data")
    MINI_PROJECT_MODELS_DIR = os.path.join(MINI_PROJECT_DIR, "models")
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16 MB CSV upload limit

    WATER_MODEL_PATH = _resolve_backend_path(
        os.getenv("WATER_MODEL_PATH"),
        os.path.join("ml_models", "water_model.pkl"),
        fallback_abs=os.path.join(MINI_PROJECT_DIR, "models", "water_model.pkl"),
    )
    ELECTRICITY_MODEL_PATH = _resolve_backend_path(
        os.getenv("ELECTRICITY_MODEL_PATH"),
        os.path.join("ml_models", "electricity_model.pkl"),
        fallback_abs=os.path.join(MINI_PROJECT_DIR, "models", "electricity_model.pkl"),
    )
    FOOD_MODEL_PATH = _resolve_backend_path(
        os.getenv("FOOD_MODEL_PATH"),
        os.path.join("ml_models", "food_model.pkl"),
        fallback_abs=os.path.join(MINI_PROJECT_DIR, "models", "food_model.pkl"),
    )

    ENABLE_DEMO_SEED = os.getenv("ENABLE_DEMO_SEED", "true").lower() == "true"
