from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.farmer_service import (
    get_farmer_options,
    get_farmer_overview,
    get_farmer_intelligence,
    recommend_crops,
    list_crop_recommendations,
    get_irrigation_advice,
    calculate_crop_profitability,
    compare_crops,
    get_agricultural_alerts,
)
from app.services.food_service import predict_food_production, get_food_forecast_series
from app.utils import get_current_user_id, log_activity

farmer_bp = Blueprint("farmer", __name__, url_prefix="/api/farmer")


@farmer_bp.get("/options")
@jwt_required()
def options():
    state = request.args.get("state")
    return jsonify(get_farmer_options(state=state)), 200


@farmer_bp.get("/overview")
@jwt_required()
def overview():
    state = (request.args.get("state") or "Karnataka").strip()
    return jsonify(get_farmer_overview(state=state)), 200


@farmer_bp.get("/intelligence")
@jwt_required()
def intelligence():
    state = (request.args.get("state") or "Karnataka").strip()
    district = (request.args.get("district") or "").strip() or None
    season = (request.args.get("season") or "Kharif").strip()
    year = request.args.get("year")
    category = (request.args.get("category") or "All").strip()
    return jsonify(
        get_farmer_intelligence(
            state=state,
            district=district,
            season=season,
            year=year,
            category=category,
        )
    ), 200


@farmer_bp.post("/recommend-crops")
@jwt_required()
def recommend():
    data = request.get_json(silent=True) or {}
    state = (data.get("state") or "").strip()
    district = (data.get("district") or "").strip() or None
    season = (data.get("season") or "Kharif").strip()
    land_area = data.get("land_area", 1.0)
    area_unit = (data.get("area_unit") or "hectares").strip()
    irrigation_available = data.get("irrigation_available")
    if isinstance(irrigation_available, str):
        val = irrigation_available.strip().lower()
        irrigation_available = True if val in ("yes", "true", "1") else (False if val in ("no", "false", "0") else None)

    try:
        result = recommend_crops(
            state=state,
            district=district,
            land_area=land_area,
            area_unit=area_unit,
            season=season,
            irrigation_available=irrigation_available,
            user_id=get_current_user_id(),
        )
        log_activity(
            "SMART_CROP_RECOMMENDATION",
            "crop_recommendation",
            result.get("id"),
            f"State={state}, Season={season}, Area={result['land_area_ha']} ha",
        )
        return jsonify(result), 200
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503


@farmer_bp.get("/recommendations")
@jwt_required()
def recommendations_history():
    return jsonify({"recommendations": list_crop_recommendations(limit=20)}), 200


@farmer_bp.post("/predict-crop")
@jwt_required()
def predict_crop():
    """Allow any logged-in user on the Farmer Dashboard to run Crop Production Prediction."""
    data = request.get_json(silent=True) or {}
    crop = (data.get("crop") or "Rice").strip()
    state = (data.get("state") or data.get("region") or "Karnataka").strip()
    district = (data.get("district") or "").strip()
    season = (data.get("season") or "Kharif").strip()
    area_raw = data.get("land_area")
    area_unit = (data.get("area_unit") or "hectares").strip()

    extra = {}
    if district:
        extra["District_Name"] = district
    if area_raw is not None and str(area_raw) != "":
        try:
            a_val = float(area_raw)
            if a_val <= 0:
                return jsonify({"error": "Land area must be greater than 0."}), 400
            extra["Area"] = a_val * 0.404686 if area_unit.lower().startswith("acre") else a_val
        except ValueError:
            return jsonify({"error": "Invalid land area value."}), 400

    try:
        result = predict_food_production(
            crop_name=crop,
            region=state,
            season_or_year=season,
            extra_features=extra,
            user_id=get_current_user_id(),
        )
        return jsonify(result), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503


@farmer_bp.get("/crop-trend")
@jwt_required()
def crop_trend():
    crop = (request.args.get("crop") or "Rice").strip()
    state = (request.args.get("state") or "Karnataka").strip()
    season = (request.args.get("season") or "Kharif").strip()
    return jsonify({"series": get_food_forecast_series(crop=crop, region=state, season=season)}), 200


@farmer_bp.post("/irrigation-advice")
@jwt_required()
def irrigation():
    data = request.get_json(silent=True) or {}
    crop = (data.get("crop") or "Rice").strip()
    state = (data.get("state") or "Karnataka").strip()
    land_area = data.get("land_area", 1.0)
    area_unit = (data.get("area_unit") or "hectares").strip()
    try:
        return jsonify(get_irrigation_advice(crop=crop, land_area=land_area, area_unit=area_unit, state=state)), 200
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400


@farmer_bp.post("/profitability")
@jwt_required()
def profitability():
    data = request.get_json(silent=True) or {}
    crop = (data.get("crop") or "Rice").strip()
    state = (data.get("state") or "Karnataka").strip()
    district = (data.get("district") or "").strip() or None
    season = (data.get("season") or "Kharif").strip()
    land_area = data.get("land_area", 1.0)
    area_unit = (data.get("area_unit") or "hectares").strip()
    expenses = data.get("cultivation_expenses", 0)
    price = data.get("selling_price", 0)
    try:
        return jsonify(
            calculate_crop_profitability(
                crop=crop,
                state=state,
                district=district,
                season=season,
                land_area=land_area,
                area_unit=area_unit,
                cultivation_expenses=expenses,
                selling_price_per_tonne=price,
            )
        ), 200
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503


@farmer_bp.post("/compare-crops")
@jwt_required()
def compare():
    data = request.get_json(silent=True) or {}
    crops = data.get("crops") or []
    state = (data.get("state") or "Karnataka").strip()
    season = (data.get("season") or "Kharif").strip()
    land_area = data.get("land_area", 1.0)
    area_unit = (data.get("area_unit") or "hectares").strip()
    price = data.get("selling_price_per_tonne")
    try:
        return jsonify(
            compare_crops(
                crops=crops,
                state=state,
                season=season,
                land_area=land_area,
                area_unit=area_unit,
                selling_price_per_tonne=price,
            )
        ), 200
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503


@farmer_bp.get("/alerts")
@jwt_required()
def alerts():
    state = request.args.get("state")
    return jsonify(get_agricultural_alerts(state=state)), 200
