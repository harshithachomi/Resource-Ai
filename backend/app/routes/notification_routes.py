from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.notification_service import (
    list_notifications,
    mark_notification_read,
    mark_all_notifications_read,
)

notification_bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@notification_bp.get("")
@jwt_required()
def get_notifications():
    category = request.args.get("category")
    severity = request.args.get("severity")
    unread_only = request.args.get("unread_only", "").lower() == "true"
    return jsonify(list_notifications(category=category, severity=severity, unread_only=unread_only, limit=80)), 200


@notification_bp.patch("/<int:notif_id>/read")
@jwt_required()
def read_one(notif_id):
    updated = mark_notification_read(notif_id)
    if not updated:
        return jsonify({"error": "Notification not found."}), 404
    return jsonify({"notification": updated}), 200


@notification_bp.post("/read-all")
@jwt_required()
def read_all():
    mark_all_notifications_read()
    return jsonify({"message": "All notifications marked as read.", "unread_count": 0}), 200
