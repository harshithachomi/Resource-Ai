import os
from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required
from app.models import Report, User
from app.services.report_service import generate_report, serialize_report
from app.utils import role_required, get_current_user_id, log_activity

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


@reports_bp.get("")
@role_required("admin", "analyst", "authority")
def list_reports():
    rows = Report.query.order_by(Report.created_at.desc()).limit(50).all()
    users_by_id = {u.id: u.email for u in User.query.all()}
    return jsonify({"reports": [serialize_report(r, users_by_id) for r in rows]}), 200


@reports_bp.post("/generate")
@role_required("admin", "analyst", "authority")
def create_report():
    data = request.get_json(silent=True) or {}
    report_type = data.get("report_type", "resource")
    region = (data.get("region") or "All Regions").strip()
    fmt = data.get("format", "pdf")
    title = (data.get("title") or "").strip() or None

    try:
        report = generate_report(
            report_type=report_type,
            region=region,
            fmt=fmt,
            title=title,
            user_id=get_current_user_id(),
        )
        log_activity("REPORT_GENERATED", "report", report["id"], f"{report['report_name']} ({fmt})")
        return jsonify({"report": report}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@reports_bp.get("/<int:report_id>/download")
@role_required("admin", "analyst", "authority")
def download_report(report_id):
    report = Report.query.get(report_id)
    if not report:
        return jsonify({"error": "Report not found."}), 404
    if not report.file_path or not os.path.isfile(report.file_path):
        return jsonify({"error": "Report file is missing on server disk. Generate a new report to download."}), 404

    log_activity("REPORT_DOWNLOADED", "report", report.id, report.report_name)
    return send_file(
        report.file_path,
        as_attachment=True,
        download_name=os.path.basename(report.file_path),
    )
