from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.cost_service import (
    list_tariffs,
    save_tariff,
    estimate_resource_cost,
    get_cost_analytics,
    generate_cost_pdf_report,
)
from app.utils import role_required, get_current_user_id, log_activity

cost_bp = Blueprint("cost", __name__, url_prefix="/api/cost")


@cost_bp.get("/tariffs")
@jwt_required()
def get_tariffs():
    rtype = request.args.get("resource_type")
    return jsonify({"tariffs": list_tariffs(resource_type=rtype)}), 200


@cost_bp.post("/tariffs")
@role_required("admin", "analyst", "authority")
def upsert_tariff():
    data = request.get_json(silent=True) or {}
    try:
        tariff = save_tariff(data, user_id=get_current_user_id())
        log_activity("TARIFF_SAVED", "resource_tariff", tariff.get("id"), f"{tariff['resource_type']} {tariff['region']} {tariff['rate_per_unit']}")
        return jsonify({"tariff": tariff}), 200
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400


@cost_bp.post("/estimate")
@role_required("admin", "analyst", "authority")
def estimate_cost():
    data = request.get_json(silent=True) or {}
    try:
        result = estimate_resource_cost(data, user_id=get_current_user_id())
        log_activity(
            "COST_ESTIMATE",
            "resource_cost_estimate",
            result.get("id"),
            f"{result['resource_type']} {result['region']} = INR {result['estimated_cost']}",
        )
        return jsonify({"estimate": result}), 201
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400


@cost_bp.get("/analytics")
@jwt_required()
def analytics():
    year_raw = request.args.get("year")
    year_num = int(year_raw) if (year_raw and year_raw.isdigit()) else None
    data = get_cost_analytics(
        resource_type=request.args.get("resource_type"),
        region=request.args.get("region"),
        category=request.args.get("category"),
        month_label=request.args.get("month"),
        year_num=year_num,
    )
    return jsonify(data), 200


@cost_bp.post("/report")
@role_required("admin", "analyst", "authority")
def cost_report():
    data = request.get_json(silent=True) or {}
    region = (data.get("region") or "All Regions").strip()
    try:
        rep = generate_cost_pdf_report(region=region, user_id=get_current_user_id())
        log_activity("COST_REPORT_GENERATED", "report", rep.get("id"), f"Region={region}")
        return jsonify({"report": rep}), 201
    except Exception as exc:
        return jsonify({"error": f"Failed to generate cost PDF report: {exc}"}), 500
