from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt, get_jwt_identity
from app.models import db, ActivityLog

_ROLE_ALIASES = {
    "admin": "admin",
    "administrator": "admin",
    "resource analyst": "analyst",
    "analyst": "analyst",
    "government / resource authority": "authority",
    "authority": "authority",
    "citizen": "citizen",
}


def normalize_role(role_value):
    if not role_value:
        return "citizen"
    return _ROLE_ALIASES.get(str(role_value).strip().lower(), str(role_value).strip().lower())


def role_required(*allowed_roles):
    """Decorator enforcing JWT authentication and role-based access control."""
    normalized_allowed = {normalize_role(r) for r in allowed_roles}

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            user_role = normalize_role(claims.get("role"))
            if user_role not in normalized_allowed:
                return (
                    jsonify(
                        {
                            "error": "Forbidden",
                            "message": f"Role '{claims.get('role')}' does not have permission for this action.",
                            "required_roles": list(allowed_roles),
                        }
                    ),
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def get_current_user_id():
    identity = get_jwt_identity()
    try:
        return int(identity) if identity is not None else None
    except (TypeError, ValueError):
        return None


def log_activity(action, entity_type=None, entity_id=None, details=None, user_id=None):
    """Persist audit log entry without blocking primary operation if logging fails."""
    try:
        uid = user_id if user_id is not None else get_current_user_id()
        parts = []
        if entity_type:
            parts.append(f"entity={entity_type}")
        if entity_id is not None:
            parts.append(f"id={entity_id}")
        if details:
            parts.append(str(details))
        description = " | ".join(parts) if parts else None

        entry = ActivityLog(
            user_id=uid,
            action=action,
            description=description,
        )
        db.session.add(entry)
        db.session.commit()
    except Exception:
        db.session.rollback()
