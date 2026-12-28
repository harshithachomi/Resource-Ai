from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import db, AllocationPlan
from app.services.allocation_service import generate_allocation_recommendation, list_allocation_plans
from app.utils import role_required, get_current_user_id, log_activity

allocation_bp = Blueprint("allocation", __name__, url_prefix="/api/allocation")


@allocation_bp.post("/recommend")
@role_required("Admin", "Resource Analyst", "Government / Resource Authority")
def recommend():
    data = request.get_json(silent=True) or {}
    region = (data.get("region") or "").strip()
    resource_type = (data.get("resource_type") or "").strip().lower()
    override_avail = data.get("current_availability")
    override_demand = data.get("predicted_demand")

    try:
        plan = generate_allocation_recommendation(
            region=region,
            resource_type=resource_type,
            user_id=get_current_user_id(),
            override_availability=override_avail,
            override_demand=override_demand,
        )
        log_activity(
            "ALLOCATION_RECOMMENDED",
            "allocation_plan",
            plan["id"],
            f"Region={region}, Resource={resource_type}",
        )
        return jsonify({"plan": plan}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@allocation_bp.get("/history")
@jwt_required()
def history():
    return jsonify({"plans": list_allocation_plans(limit=50)}), 200


@allocation_bp.patch("/<int:plan_id>/status")
@role_required("admin", "authority")
def update_status(plan_id):
    plan = AllocationPlan.query.get(plan_id)
    if not plan:
        return jsonify({"error": "Allocation plan not found."}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get("status") or "").strip().lower()

    if new_status not in ("pending", "approved", "rejected"):
        return jsonify({"error": "status must be pending, approved, or rejected."}), 400

    plan.status = new_status
    plan.reviewed_by = get_current_user_id()
    plan.reviewed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.session.commit()

    log_activity(
        "ALLOCATION_REVIEWED",
        "allocation_plan",
        plan.id,
        f"Status -> {new_status}",
    )
    return jsonify({"plan": plan.to_dict()}), 200
