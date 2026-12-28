from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import Prediction, ModelMetric
from app.services import (
    get_water_model_status,
    get_electricity_model_status,
    get_food_model_status,
)
from app.services.water_service import get_water_history_data, get_water_forecast_series
from app.services.electricity_service import get_electricity_history_data, get_electricity_forecast_series
from app.services.food_service import get_food_history_data, get_food_forecast_series
from app.services.historical_analysis_service import get_historical_insights

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


@analytics_bp.get("/overview")
@jwt_required()
def overview():
    resource = request.args.get("resource")
    q = Prediction.query
    if resource in ("water", "electricity", "food"):
        q = q.filter_by(resource_type=resource)
    preds = q.order_by(Prediction.created_at.desc()).limit(50).all()

    counts = {
        "water": Prediction.query.filter_by(resource_type="water").count(),
        "electricity": Prediction.query.filter_by(resource_type="electricity").count(),
        "food": Prediction.query.filter_by(resource_type="food").count(),
    }

    # Provide complete Historical (actual) + ML Predicted (through 2026-2027) series
    res_key = resource if resource in ("water", "electricity", "food") else "water"
    if res_key == "electricity":
        comparison_series = get_electricity_forecast_series("Karnataka")
    elif res_key == "food":
        comparison_series = get_food_forecast_series("Rice", "Karnataka", "Kharif")
    else:
        comparison_series = get_water_forecast_series("Karnataka")

    return (
        jsonify(
            {
                "prediction_counts": counts,
                "history": [p.to_dict() for p in preds],
                "comparison_series": comparison_series,
            }
        ),
        200,
    )


@analytics_bp.get("/model-performance")
@jwt_required()
def model_performance():
    statuses = {
        "water": get_water_model_status(),
        "electricity": get_electricity_model_status(),
        "food": get_food_model_status(),
    }

    performance = []
    for res in ("water", "electricity", "food"):
        metric_rows = ModelMetric.query.filter_by(resource_type=res).all()
        pred_count = Prediction.query.filter_by(resource_type=res).count()
        latest_m = metric_rows[-1] if metric_rows else None
        performance.append(
            {
                "resource": res,
                "model_ready": statuses[res]["model_ready"],
                "model_status": statuses[res]["status"],
                "evaluations_count": pred_count,
                "mae": latest_m.mae if latest_m else None,
                "rmse": latest_m.rmse if latest_m else None,
                "r2": latest_m.r2_score if latest_m else None,
                "metrics": [m.to_dict() for m in metric_rows],
            }
        )

    return jsonify({"models": performance}), 200


@analytics_bp.get("/historical-insights")
@jwt_required()
def historical_insights():
    return jsonify(get_historical_insights()), 200
