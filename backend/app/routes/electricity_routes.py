from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import Prediction
from app.services.electricity_service import (
    predict_electricity_demand,
    get_electricity_model_status,
    get_electricity_history_data,
    get_electricity_forecast_series,
    get_electricity_demand_comparison,
)
from app.services.threshold_service import get_threshold_config, annotate_series_with_danger
from app.utils import role_required, get_current_user_id, log_activity

electricity_bp = Blueprint("electricity", __name__, url_prefix="/api/electricity")


@electricity_bp.get("/model-info")
def model_info():
    return jsonify(get_electricity_model_status()), 200


@electricity_bp.post("/predict")
@role_required("admin", "analyst", "authority")
def predict():
    data = request.get_json(silent=True) or {}
    location = (data.get("location") or data.get("state") or "").strip()
    period = (data.get("period") or "Next Year").strip()
    extra_features = data.get("features") or {}

    if not location and not extra_features:
        return jsonify({"error": "Provide 'location'/'state' or 'features'."}), 400

    try:
        result = predict_electricity_demand(
            location=location,
            period_label=period,
            extra_features=extra_features,
            user_id=get_current_user_id(),
        )
        log_activity(
            "ELECTRICITY_PREDICTION",
            "prediction",
            result.get("id"),
            f"Location={result.get('location')}, Period={period}, Predicted={result.get('predicted_value')} GWh",
        )
        return jsonify(result), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503


@electricity_bp.get("/history")
@jwt_required()
def history():
    location = request.args.get("location")
    csv_hist = get_electricity_history_data(location=location, limit=100)
    predictions = (
        Prediction.query.filter_by(resource_type="electricity")
        .order_by(Prediction.created_at.desc())
        .limit(20)
        .all()
    )

    raw_series = get_electricity_forecast_series(location=location)
    hist_vals = [p["actual"] for p in raw_series if p.get("actual") is not None]
    hist_avg = (sum(hist_vals) / len(hist_vals)) if hist_vals else None
    tcfg = get_threshold_config(
        "electricity",
        "generation_gwh",
        region=location or "All Regions",
        dynamic_baseline=hist_avg,
        unit_override="GWh",
    )
    danger_analysis = annotate_series_with_danger(
        raw_series, tcfg, resource_label="Electricity Generation", region=location or "All Regions"
    )

    return (
        jsonify(
            {
                "locations": csv_hist["locations"],
                "historical_data": csv_hist["records"],
                "series": danger_analysis["series"],
                "threshold": danger_analysis["threshold"],
                "danger_summary": danger_analysis["danger_summary"],
                "demand_comparison": get_electricity_demand_comparison(location or "Karnataka"),
                "predictions": [p.to_dict() for p in predictions],
                "model_status": get_electricity_model_status(),
            }
        ),
        200,
    )
