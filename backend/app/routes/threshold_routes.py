from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.threshold_service import list_all_thresholds, upsert_threshold
from app.utils import role_required, get_current_user_id, log_activity

threshold_bp = Blueprint("thresholds", __name__, url_prefix="/api/thresholds")


@threshold_bp.get("")
@jwt_required()
def get_thresholds():
    return jsonify({"thresholds": list_all_thresholds()}), 200


@threshold_bp.patch("")
@role_required("admin", "analyst", "authority")
def update_threshold():
    data = request.get_json(silent=True) or {}
    resource_type = (data.get("resource_type") or "").strip().lower()
    metric_key = (data.get("metric_key") or "").strip()
    region = (data.get("region") or "All Regions").strip()
    if not resource_type or not metric_key:
        return jsonify({"error": "resource_type and metric_key are required."}), 400
    if "danger_threshold" not in data or "warning_threshold" not in data:
        return jsonify({"error": "danger_threshold and warning_threshold are required."}), 400
    try:
        updated = upsert_threshold(
            resource_type=resource_type,
            metric_key=metric_key,
            region=region,
            danger_threshold=data["danger_threshold"],
            warning_threshold=data["warning_threshold"],
            direction=data.get("direction"),
            unit=data.get("unit"),
            description=data.get("description"),
            user_id=get_current_user_id(),
        )
        log_activity(
            "THRESHOLD_UPDATED",
            "resource_threshold",
            updated.get("id"),
            f"{resource_type}.{metric_key} ({region}) danger={updated['danger_threshold']} warning={updated['warning_threshold']}",
        )
        return jsonify({"threshold": updated}), 200
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400
