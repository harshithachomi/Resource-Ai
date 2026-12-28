from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.live_data_service import (
    list_sources_and_logs,
    refresh_dataset_source,
    get_india_map_data,
)
from app.utils import role_required, get_current_user_id, log_activity

live_data_bp = Blueprint("live_data", __name__, url_prefix="/api/live-data")


@live_data_bp.get("/sources")
@jwt_required()
def get_sources():
    return jsonify(list_sources_and_logs(limit_logs=30)), 200


@live_data_bp.post("/refresh")
@role_required("admin", "analyst", "authority")
def refresh_sources():
    data = request.get_json(silent=True) or {}
    source_id = data.get("source_id")
    try:
        result = refresh_dataset_source(source_id=source_id, user_id=get_current_user_id())
        log_activity("DATASET_REFRESH", "dataset_source", source_id, f"Checked {result['checked_count']} source(s)")
        return jsonify(result), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 404


@live_data_bp.get("/india-map")
@jwt_required()
def india_map():
    return jsonify(get_india_map_data()), 200
