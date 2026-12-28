from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from app.models import db, User
from app.utils import log_activity
from app.utils.auth_utils import normalize_role

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    requested_role = normalize_role(data.get("role") or "citizen")

    if not name or not email or not password:
        return jsonify({"error": "name, email, and password are required."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400

    if requested_role not in ("admin", "analyst", "authority", "citizen", "farmer"):
        return jsonify({"error": "Invalid role selected."}), 400

    safe_role = requested_role if requested_role in ("citizen", "analyst", "farmer") else "citizen"

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
        role=safe_role,
        account_status="active",
    )
    db.session.add(user)
    db.session.commit()
    log_activity("USER_REGISTERED", "user", user.id, f"Registered as {safe_role}", user_id=user.id)

    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "email": user.email, "name": user.name},
    )
    return jsonify({"access_token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    selected_role = data.get("role")

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    if user.account_status != "active":
        return jsonify({"error": "This user account has been deactivated."}), 403

    if selected_role and normalize_role(selected_role) != normalize_role(user.role):
        return (
            jsonify(
                {
                    "error": f"Role mismatch: this account is registered as '{user.role}', not '{selected_role}'."
                }
            ),
            403,
        )

    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "email": user.email, "name": user.name},
    )
    log_activity("USER_LOGIN", "user", user.id, f"Logged in as {user.role}", user_id=user.id)
    return jsonify({"access_token": token, "user": user.to_dict()}), 200


@auth_bp.get("/me")
@jwt_required()
def me():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    return jsonify({"user": user.to_dict()}), 200


@auth_bp.post("/logout")
@jwt_required()
def logout():
    user_id = int(get_jwt_identity())
    log_activity("USER_LOGOUT", "user", user_id, "User signed out", user_id=user_id)
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400
    return (
        jsonify(
            {
                "message": "If an account exists for that email, contact your system administrator or check your configured mail relay for reset instructions."
            }
        ),
        200,
    )
