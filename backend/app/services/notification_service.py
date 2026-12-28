"""Centralized Notification Service (Phase 15).

Stores notifications for critical shortages, danger threshold crossings,
anomalies, new predictions, dataset refresh results, and system events.
NO payment or billing notifications.
"""

from app.models import db, NotificationRecord


def create_notification(category, severity, title, message, resource_type=None, region=None, dedupe=True):
    """Persist a notification record safely without interrupting primary API operations."""
    try:
        cat = category if category in ("shortage", "danger", "anomaly", "prediction", "dataset", "system") else "system"
        sev = severity.upper() if severity and severity.upper() in ("SAFE", "WARNING", "CRITICAL", "INFO") else "INFO"

        if dedupe:
            existing = NotificationRecord.query.filter_by(
                category=cat,
                title=title[:200],
                resource_type=resource_type,
                region=region,
                is_read=False,
            ).first()
            if existing:
                return existing.to_dict()

        rec = NotificationRecord(
            category=cat,
            severity=sev,
            resource_type=resource_type,
            region=region,
            title=title[:200],
            message=message,
            is_read=False,
        )
        db.session.add(rec)
        db.session.commit()
        return rec.to_dict()
    except Exception:
        db.session.rollback()
        return None


def list_notifications(category=None, severity=None, unread_only=False, limit=60):
    q = NotificationRecord.query
    if category in ("shortage", "danger", "anomaly", "prediction", "dataset", "system"):
        q = q.filter_by(category=category)
    if severity and severity.upper() in ("SAFE", "WARNING", "CRITICAL", "INFO"):
        q = q.filter_by(severity=severity.upper())
    if unread_only:
        q = q.filter_by(is_read=False)
    rows = q.order_by(NotificationRecord.created_at.desc()).limit(limit).all()
    unread_count = NotificationRecord.query.filter_by(is_read=False).count()
    return {
        "notifications": [r.to_dict() for r in rows],
        "unread_count": unread_count,
    }


def mark_notification_read(notif_id):
    rec = NotificationRecord.query.get(notif_id)
    if not rec:
        return None
    rec.is_read = True
    db.session.commit()
    return rec.to_dict()


def mark_all_notifications_read():
    NotificationRecord.query.filter_by(is_read=False).update({"is_read": True})
    db.session.commit()
    return 0
