from datetime import date, datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import db, ShortageAlert
from app.utils import role_required, log_activity

alerts_bp = Blueprint("alerts", __name__, url_prefix="/api/alerts")


@alerts_bp.get("")
@jwt_required()
def list_alerts():
    resource = (request.args.get("resource_type") or "").strip().lower()
    region = (request.args.get("region") or "").strip()
    risk = (request.args.get("risk_level") or "").strip().lower()
    status = (request.args.get("status") or "").strip().lower()

    q = ShortageAlert.query
    if resource in ("water", "electricity", "food"):
        q = q.filter_by(resource_type=resource)
    if region:
        q = q.filter(ShortageAlert.region.ilike(f"%{region}%"))
    if risk in ("low", "medium", "high", "critical"):
        q = q.filter_by(risk_level=risk)
    if status in ("active", "reviewed", "resolved"):
        q = q.filter_by(status=status)

    alerts = q.order_by(ShortageAlert.created_at.desc()).all()
    return jsonify({"alerts": [a.to_dict() for a in alerts]}), 200


@alerts_bp.post("")
@role_required("admin", "analyst", "authority")
def create_alert():
    data = request.get_json(silent=True) or {}
    resource = (data.get("resource_type") or "").strip().lower()
    risk = (data.get("risk_level") or "").strip().lower()
    region = (data.get("region") or "").strip()
    alert_message = (data.get("alert_message") or data.get("description") or "").strip()
    expected_date_raw = data.get("expected_date")

    if resource not in ("water", "electricity", "food"):
        return jsonify({"error": "resource_type must be water, electricity, or food."}), 400
    if risk not in ("low", "medium", "high", "critical"):
        return jsonify({"error": "risk_level must be low, medium, high, or critical."}), 400
    if not region or not alert_message:
        return jsonify({"error": "region and alert_message are required."}), 400

    parsed_date = None
    if expected_date_raw:
        try:
            parsed_date = datetime.strptime(str(expected_date_raw)[:10], "%Y-%m-%d").date()
        except ValueError:
            return jsonify({"error": "expected_date must be YYYY-MM-DD."}), 400
    else:
        parsed_date = date.today()

    alert = ShortageAlert(
        resource_type=resource,
        risk_level=risk,
        region=region,
        alert_message=alert_message,
        expected_date=parsed_date,
        status="active",
    )
    db.session.add(alert)
    db.session.commit()
    log_activity("ALERT_CREATED", "shortage_alert", alert.id, f"{risk} risk in {region}")
    return jsonify({"alert": alert.to_dict()}), 201


@alerts_bp.patch("/<int:alert_id>/status")
@role_required("admin", "analyst", "authority")
def update_alert_status(alert_id):
    alert = ShortageAlert.query.get(alert_id)
    if not alert:
        return jsonify({"error": "Alert not found."}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get("status") or "").strip().lower()
    if new_status not in ("active", "reviewed", "resolved"):
        return jsonify({"error": "status must be active, reviewed, or resolved."}), 400

    alert.status = new_status
    db.session.commit()
    log_activity("ALERT_STATUS_UPDATED", "shortage_alert", alert.id, f"Status -> {new_status}")
    return jsonify({"alert": alert.to_dict()}), 200
