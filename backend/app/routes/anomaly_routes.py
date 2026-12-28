from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.anomaly_service import run_anomaly_scan, list_anomalies
from app.utils import role_required, log_activity

anomaly_bp = Blueprint("anomalies", __name__, url_prefix="/api/anomalies")


@anomaly_bp.get("")
@jwt_required()
def get_anomalies():
    rtype = request.args.get("resource_type")
    sev = request.args.get("severity")
    anomalies = list_anomalies(resource_type=rtype, severity=sev, limit=60)
    return jsonify({"anomalies": anomalies, "count": len(anomalies)}), 200


@anomaly_bp.post("/scan")
@role_required("admin", "analyst", "authority")
def scan():
    data = request.get_json(silent=True) or {}
    z_thresh = float(data.get("z_threshold", 2.5))
    found = run_anomaly_scan(z_threshold=z_thresh)
    log_activity("ANOMALY_SCAN", "anomaly_record", None, f"z>={z_thresh}, records={len(found)}")
    return jsonify({"anomalies": found, "count": len(found)}), 200
