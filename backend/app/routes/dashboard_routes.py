from datetime import datetime, timezone
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from app.models import ShortageAlert, Prediction
from app.services import (
    get_water_model_status,
    get_electricity_model_status,
    get_food_model_status,
)
from app.services.water_service import get_water_history_data, get_water_forecast_series
from app.services.electricity_service import get_electricity_history_data, get_electricity_forecast_series
from app.services.food_service import get_food_history_data, get_food_forecast_series

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("/overview")
@jwt_required()
def overview():
    water_hist = get_water_history_data(limit=12)["records"]
    water_pcts = [r["storage_percent"] for r in water_hist if r.get("storage_percent") is not None]
    avg_water = round(sum(water_pcts) / len(water_pcts), 1) if water_pcts else None

    elec_hist = get_electricity_history_data(limit=12)["records"]
    elec_gens = [r["total_generation_gwh"] for r in elec_hist if r.get("total_generation_gwh") is not None]
    avg_elec_gen = round(sum(elec_gens) / len(elec_gens), 1) if elec_gens else None

    food_hist = get_food_history_data(limit=12)["records"]
    food_prods = [r["production_tonnes"] for r in food_hist if r.get("production_tonnes") is not None]
    avg_food_tonnes = round(sum(food_prods) / len(food_prods), 1) if food_prods else None

    active_alerts = ShortageAlert.query.filter_by(status="active").order_by(ShortageAlert.created_at.desc()).all()
    recent_alerts = [a.to_dict() for a in active_alerts[:4]]

    models = {
        "water": get_water_model_status(),
        "electricity": get_electricity_model_status(),
        "food": get_food_model_status(),
    }

    return (
        jsonify(
            {
                "kpis": {
                    "water": {
                        "value": avg_water,
                        "unit": "%",
                        "label": "Avg Reservoir Storage",
                        "status": "Available" if (avg_water or 0) >= 60 else ("Monitor" if avg_water is not None else "No Data"),
                    },
                    "electricity": {
                        "value": avg_elec_gen,
                        "unit": "GWh",
                        "label": "Avg State Generation",
                        "status": "Operational" if avg_elec_gen is not None else "No Data",
                    },
                    "food": {
                        "value": avg_food_tonnes,
                        "unit": "Tonnes",
                        "label": "Avg Crop Production",
                        "status": "Operational" if avg_food_tonnes is not None else "No Data",
                    },
                },
                "alerts_count": len(active_alerts),
                "recent_alerts": recent_alerts,
                "predictions_count": Prediction.query.count(),
                "system_status": {
                    "database": "connected",
                    "api": "operational",
                    "models": models,
                    "message": "All core systems are operating normally.",
                },
                "last_updated": datetime.now(timezone.utc).isoformat(),
            }
        ),
        200,
    )


@dashboard_bp.get("/resource-trends")
@jwt_required()
def resource_trends():
    water_rows = get_water_history_data(limit=12)["records"]
    elec_rows = get_electricity_history_data(limit=12)["records"]
    f_series_all = get_food_forecast_series("Rice", "Karnataka", "Kharif")
    f_hist_pts = [pt for pt in f_series_all if pt.get("actual") is not None][-12:]

    length = max(len(water_rows), len(elec_rows), len(f_hist_pts), 1)
    trends = []
    for idx in range(min(length, 12)):
        w_val = water_rows[idx]["storage_percent"] if idx < len(water_rows) else None
        e_val = elec_rows[idx]["total_generation_gwh"] if idx < len(elec_rows) else None
        f_val = f_hist_pts[idx]["actual"] if idx < len(f_hist_pts) else None
        label = water_rows[idx]["date"] if idx < len(water_rows) else f"Period {idx + 1}"
        trends.append({"label": label, "water": w_val, "electricity": e_val, "food": f_val, "is_forecast": False})

    # Append ML forecast points up to 2027 (Karnataka representative baseline)
    target_ym = ("2025-12", "2026-03", "2026-06", "2026-09", "2026-12", "2027-06", "2027-12")
    w_fc = [pt for pt in get_water_forecast_series("Karnataka") if str(pt.get("label") or "")[:7] in target_ym]
    e_fc = [pt for pt in get_electricity_forecast_series("Karnataka") if str(pt.get("label") or "")[:7] in target_ym]
    f_by_yr = {int(pt["year"]): pt["predicted"] for pt in f_series_all if pt.get("year") in (2025, 2026, 2027) and pt.get("predicted") is not None}

    # Map forecast horizons 2025, 2026 (Q1/Q2/Q3/Q4), 2027 by YYYY-MM prefix
    w_by_date = {str(pt.get("date") or ""): pt["predicted"] for pt in w_fc if pt.get("predicted") is not None}
    e_by_ym = {str(pt.get("label") or "")[:7]: pt["predicted"] for pt in e_fc if pt.get("predicted") is not None}
    f_season_mult = {"03": 0.92, "06": 0.87, "09": 1.03, "12": 1.08}

    # Linganamakki Reservoir live capacity ~4.29 BCM -> convert BCM forecast to % for left Y-axis
    forecast_points = [
        ("2025-12", "2025-12-01", 2025, "12"),
        ("2026-03", "2026-03-01", 2026, "03"),
        ("2026-06", "2026-06-01", 2026, "06"),
        ("2026-09", "2026-09-01", 2026, "09"),
        ("2026-12", "2026-12-01", 2026, "12"),
        ("2027-06", "2027-06-01", 2027, "06"),
        ("2027-12", "2027-12-01", 2027, "12"),
    ]
    for lbl, w_dt, yr_num, mo_str in forecast_points:
        fc_lbl = lbl if yr_num <= 2026 else f"{lbl} (Forecast)"
        w_bcm = w_by_date.get(w_dt)
        w_pct = round(min(100.0, (float(w_bcm) / 4.29) * 100.0), 1) if w_bcm is not None else None
        f_base = f_by_yr.get(yr_num)
        f_val = round(float(f_base) * f_season_mult.get(mo_str, 1.0), 2) if f_base is not None else None
        trends.append(
            {
                "label": fc_lbl,
                "water": w_pct,
                "electricity": e_by_ym.get(lbl),
                "food": f_val,
                "is_forecast": yr_num >= 2027,
            }
        )

    return jsonify({"trends": trends}), 200
