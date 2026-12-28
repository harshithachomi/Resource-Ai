from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import Prediction
from app.services.water_service import (
    predict_water_storage,
    get_water_model_status,
    get_water_history_data,
    get_water_forecast_series,
    get_water_demand_comparison,
)
from app.services.threshold_service import get_threshold_config, annotate_series_with_danger
from app.utils import role_required, get_current_user_id, log_activity

water_bp = Blueprint("water", __name__, url_prefix="/api/water")


@water_bp.get("/model-info")
def model_info():
    return jsonify(get_water_model_status()), 200


@water_bp.post("/predict")
@role_required("admin", "analyst", "authority")
def predict():
    data = request.get_json(silent=True) or {}
    region = (data.get("region") or data.get("reservoir_name") or "").strip()
    period = (data.get("period") or "Next 30 Days").strip()
    extra_features = data.get("features") or {}

    if not region and not extra_features:
        return jsonify({"error": "Provide 'region'/'reservoir_name' or 'features'."}), 400

    try:
        result = predict_water_storage(
            region=region,
            period_label=period,
            extra_features=extra_features,
            user_id=get_current_user_id(),
        )
        log_activity(
            "WATER_PREDICTION",
            "prediction",
            result.get("id"),
            f"Region={result.get('region')}, Period={period}, Predicted={result.get('predicted_value')} BCM",
        )
        return jsonify(result), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503


@water_bp.get("/history")
@jwt_required()
def history():
    region = request.args.get("region")
    csv_hist = get_water_history_data(region=region, limit=100)
    predictions = (
        Prediction.query.filter_by(resource_type="water")
        .order_by(Prediction.created_at.desc())
        .limit(20)
        .all()
    )

    raw_series = get_water_forecast_series(region=region)
    hist_caps = [r.get("live_capacity_frl") for r in csv_hist["records"] if r.get("live_capacity_frl")]
    dyn_cap = (sum(hist_caps) / len(hist_caps)) if hist_caps else None
    tcfg = get_threshold_config(
        "water",
        "storage_bcm",
        region=region or "All Regions",
        dynamic_baseline=dyn_cap,
        unit_override="BCM",
    )
    danger_analysis = annotate_series_with_danger(
        raw_series, tcfg, resource_label="Water Reservoir Storage", region=region or "All Regions"
    )

    return (
        jsonify(
            {
                "regions": csv_hist["regions"],
                "reservoirs": csv_hist["reservoirs"],
                "historical_data": csv_hist["records"],
                "series": danger_analysis["series"],
                "threshold": danger_analysis["threshold"],
                "danger_summary": danger_analysis["danger_summary"],
                "demand_comparison": get_water_demand_comparison(region or "Karnataka"),
                "predictions": [p.to_dict() for p in predictions],
                "model_status": get_water_model_status(),
            }
        ),
        200,
    )
