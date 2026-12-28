import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy import text
from app.config import Config
from app.models import db
from app.routes import ALL_BLUEPRINTS
from app.services import (
    seed_initial_data,
    get_water_model_status,
    get_electricity_model_status,
    get_food_model_status,
)
from app.utils import SHORTAGE_THRESHOLDS

jwt = JWTManager()


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    os.makedirs(app.config["DATASETS_FOLDER"], exist_ok=True)
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    os.makedirs(app.config["REPORT_FOLDER"], exist_ok=True)
    os.makedirs(os.path.join(os.path.dirname(app.config["UPLOAD_FOLDER"]), "ml_models"), exist_ok=True)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )
    db.init_app(app)
    jwt.init_app(app)

    for bp in ALL_BLUEPRINTS:
        app.register_blueprint(bp)

    @app.get("/api/health")
    def health_check():
        db_ok = False
        db_error = None
        try:
            db.session.execute(text("SELECT 1"))
            db_ok = True
        except Exception as exc:
            db_error = str(exc)

        return (
            jsonify(
                {
                    "status": "ok" if db_ok else "degraded",
                    "database": {
                        "engine": "MySQL",
                        "connected": db_ok,
                        "database_name": app.config["MYSQL_DATABASE"],
                        "error": db_error,
                    },
                    "models": {
                        "water": get_water_model_status(),
                        "electricity": get_electricity_model_status(),
                        "food": get_food_model_status(),
                    },
                    "thresholds": SHORTAGE_THRESHOLDS,
                }
            ),
            200 if db_ok else 503,
        )

    @jwt.unauthorized_loader
    def handle_missing_jwt(reason):
        return jsonify({"error": "Authentication required", "message": reason}), 401

    @jwt.invalid_token_loader
    def handle_invalid_jwt(reason):
        return jsonify({"error": "Invalid token", "message": reason}), 401

    @jwt.expired_token_loader
    def handle_expired_jwt(jwt_header, jwt_payload):
        return jsonify({"error": "Token expired", "message": "Please sign in again."}), 401

    @app.errorhandler(404)
    def handle_404(_err):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(413)
    def handle_413(_err):
        return jsonify({"error": "Uploaded file exceeds maximum allowed size (16 MB)."}), 413

    @app.errorhandler(500)
    def handle_500(err):
        return jsonify({"error": "Internal server error", "message": str(err)}), 500

    with app.app_context():
        try:
            db.session.execute(text("SELECT 1"))
            if app.config.get("ENABLE_DEMO_SEED"):
                seed_initial_data()
            from app.services.threshold_service import seed_default_thresholds
            from app.services.cost_service import seed_default_tariffs
            from app.services.live_data_service import seed_default_sources
            from app.models import CropRecommendation
            CropRecommendation.__table__.create(db.engine, checkfirst=True)
            seed_default_thresholds()
            seed_default_tariffs()
            seed_default_sources()
        except Exception as exc:
            app.logger.warning(
                "MySQL initialization skipped or unreachable at startup (%s). "
                "Verify backend/.env MySQL settings for resourcetwin_db.",
                exc,
            )

    return app
