from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash
from app.models import db, User, ActivityLog
from app.utils import role_required, get_current_user_id, log_activity
from app.utils.auth_utils import normalize_role

users_bp = Blueprint("users", __name__, url_prefix="/api/users")

VALID_DB_ROLES = ("admin", "analyst", "authority", "citizen", "farmer")


@users_bp.get("")
@role_required("admin")
def list_users():
    users = User.query.order_by(User.created_at.desc()).all()
    return jsonify({"users": [u.to_dict() for u in users]}), 200


@users_bp.post("")
@role_required("admin")
def create_user():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = normalize_role(data.get("role") or "citizen")

    if not name or not email or not password:
        return jsonify({"error": "name, email, and password are required."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400
    if role not in VALID_DB_ROLES:
        return jsonify({"error": f"Role must be one of {VALID_DB_ROLES}."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "A user with that email already exists."}), 409

    user = User(
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
        role=role,
        account_status="active",
    )
    db.session.add(user)
    db.session.commit()
    log_activity("USER_CREATED", "user", user.id, f"Admin created {email} ({role})")
    return jsonify({"user": user.to_dict()}), 201


@users_bp.patch("/<int:user_id>")
@role_required("admin")
def update_user(user_id):
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    new_name = data.get("name") or data.get("full_name")
    if new_name:
        user.name = new_name.strip()
    if "role" in data:
        norm_role = normalize_role(data["role"])
        if norm_role not in VALID_DB_ROLES:
            return jsonify({"error": f"Role must be one of {VALID_DB_ROLES}."}), 400
        user.role = norm_role
    if "account_status" in data or "is_active" in data:
        if "account_status" in data:
            next_status = "active" if str(data["account_status"]).lower() == "active" else "inactive"
        else:
            next_status = "active" if bool(data["is_active"]) else "inactive"
        if user.id == get_current_user_id() and next_status != "active":
            return jsonify({"error": "You cannot deactivate your own active Admin account."}), 400
        user.account_status = next_status
    if data.get("password"):
        if len(data["password"]) < 6:
            return jsonify({"error": "Password must be at least 6 characters."}), 400
        user.password_hash = generate_password_hash(data["password"])

    db.session.commit()
    log_activity("USER_UPDATED", "user", user.id, f"Updated {user.email}")
    return jsonify({"user": user.to_dict()}), 200


@users_bp.delete("/<int:user_id>")
@role_required("admin")
def delete_user(user_id):
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    if user.id == get_current_user_id():
        return jsonify({"error": "Cannot delete your own logged-in Admin account."}), 400

    email = user.email
    db.session.delete(user)
    db.session.commit()
    log_activity("USER_DELETED", "user", user_id, f"Deleted {email}")
    return jsonify({"message": "User deleted."}), 200


@users_bp.get("/activity-logs")
@role_required("admin")
def list_activity_logs():
    limit = min(int(request.args.get("limit", 100)), 200)
    logs = ActivityLog.query.order_by(ActivityLog.created_at.desc()).limit(limit).all()
    users_by_id = {u.id: u.email for u in User.query.all()}
    return (
        jsonify(
            {
                "logs": [
                    {
                        "id": entry.id,
                        "user_id": entry.user_id,
                        "user_email": users_by_id.get(entry.user_id, "System"),
                        "action": entry.action,
                        "description": entry.description,
                        "created_at": entry.created_at.isoformat() if entry.created_at else None,
                    }
                    for entry in logs
                ]
            }
        ),
        200,
    )
