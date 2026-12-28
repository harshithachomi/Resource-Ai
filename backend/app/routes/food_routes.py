from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import Prediction
from app.services.food_service import (
    predict_food_production,
    get_food_model_status,
    get_food_history_data,
    get_food_forecast_series,
)
from app.services.threshold_service import get_threshold_config, annotate_series_with_danger
from app.utils import role_required, get_current_user_id, log_activity

food_bp = Blueprint("food", __name__, url_prefix="/api/food")


@food_bp.get("/model-info")
def model_info():
    return jsonify(get_food_model_status()), 200


@food_bp.post("/predict")
@role_required("admin", "analyst", "authority")
def predict():
    data = request.get_json(silent=True) or {}
    crop = (data.get("crop") or "").strip()
    region = (data.get("region") or "").strip()
    season = (data.get("season") or "Kharif").strip()
    extra_features = data.get("features") or {}

    if not crop and not region and not extra_features:
        return jsonify({"error": "Provide 'crop'/'region' or 'features'."}), 400

    try:
        result = predict_food_production(
            crop_name=crop,
            region=region,
            season_or_year=season,
            extra_features=extra_features,
            user_id=get_current_user_id(),
        )
        log_activity(
            "FOOD_PREDICTION",
            "prediction",
            result.get("id"),
            f"Crop={result.get('crop')}, Region={result.get('region')}, Predicted={result.get('expected_production_tons')} Tonnes",
        )
        return jsonify(result), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503


@food_bp.get("/history")
@jwt_required()
def history():
    crop = request.args.get("crop")
    region = request.args.get("region")
    season = request.args.get("season")
    csv_hist = get_food_history_data(crop=crop, region=region, season=season, limit=60)
    predictions = (
        Prediction.query.filter_by(resource_type="food")
        .order_by(Prediction.created_at.desc())
        .limit(20)
        .all()
    )
    raw_series = get_food_forecast_series(crop=crop, region=region, season=season)
    hist_vals = [p["actual"] for p in raw_series if p.get("actual") is not None]
    hist_avg = round(sum(hist_vals) / len(hist_vals), 2) if hist_vals else None
    fc_vals = [p["predicted"] for p in raw_series if p.get("actual") is None and p.get("predicted") is not None]
    latest_fc = fc_vals[-1] if fc_vals else None
    var_pct = round(((latest_fc - hist_avg) / hist_avg) * 100.0, 2) if (latest_fc is not None and hist_avg and hist_avg > 0) else None
    tcfg = get_threshold_config(
        "food",
        "production_tonnes",
        region=region or "All Regions",
        dynamic_baseline=hist_avg,
        unit_override="Tonnes",
    )
    danger_analysis = annotate_series_with_danger(
        raw_series, tcfg, resource_label=f"{crop or 'Crop'} Production", region=region or "All Regions"
    )
    return (
        jsonify(
            {
                "crops": csv_hist["crops"],
                "regions": csv_hist["regions"],
                "seasons": csv_hist["seasons"],
                "historical_data": csv_hist["records"],
                "series": danger_analysis["series"],
                "threshold": danger_analysis["threshold"],
                "danger_summary": danger_analysis["danger_summary"],
                "historical_average_tons": hist_avg,
                "latest_forecast_tons": latest_fc,
                "production_variation_percent": var_pct,
                "predictions": [p.to_dict() for p in predictions],
                "model_status": get_food_model_status(),
            }
        ),
        200,
    )
