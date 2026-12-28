"""Hypothetical Scenario Simulation Service (Part 2).

Uses real baseline data from processed CSVs / MySQL predictions where available,
applies NetworkX dependency weights, and stores results in `resourcetwin_db.simulation_results`.
Explicitly marks all outputs as hypothetical estimates, NOT actual ML forecasts.
"""

import os
import pandas as pd
from flask import current_app
from app.models import db, SimulationResult, Prediction
from app.services.dependency_service import build_dependency_graph
from app.services.threshold_service import get_threshold_config, classify_value


def _get_real_baselines(region):
    proc_dir = current_app.config.get("MINI_PROJECT_PROCESSED_DIR", "")
    water_pct = None
    elec_gen_gwh = None
    elec_est_demand_gwh = None

    # 1. Water baseline (% storage) from water_demand_availability.csv or water_with_states.csv
    wda_csv = os.path.join(proc_dir, "water_demand_availability.csv")
    if os.path.isfile(wda_csv):
        wda = pd.read_csv(wda_csv)
        m = wda[wda["State"].astype(str).str.lower() == region.lower()]
        if not m.empty:
            water_pct = round(float(m.sort_values("Year").iloc[-1]["Average_Storage_Percentage"]), 2)

    if water_pct is None:
        latest_w = (
            Prediction.query.filter_by(resource_type="water", region=region)
            .order_by(Prediction.created_at.desc())
            .first()
        )
        if latest_w:
            water_pct = round(float(latest_w.predicted_value), 2)

    # 2. Electricity baseline (GWh) from electricity_demand_supply_analysis.csv
    eds_csv = os.path.join(proc_dir, "electricity_demand_supply_analysis.csv")
    if os.path.isfile(eds_csv):
        eds = pd.read_csv(eds_csv)
        m = eds[eds["State"].astype(str).str.lower() == region.lower()]
        if not m.empty:
            row = m.sort_values("Year").iloc[-1]
            elec_gen_gwh = round(float(row["Electricity_Generation_GWh"]), 2)
            elec_est_demand_gwh = round(float(row["Estimated_Electricity_Demand_GWh"]), 2)

    # 3. Food baseline (Tonnes) from agriculture_features.csv
    food_tonnes = None
    ag_csv = os.path.join(proc_dir, "agriculture", "agriculture_features.csv")
    if os.path.isfile(ag_csv):
        ag = pd.read_csv(ag_csv, usecols=["State_Name", "Crop_Year", "Production"])
        m = ag[ag["State_Name"].astype(str).str.lower() == region.lower()]
        if not m.empty:
            latest_yr = m["Crop_Year"].max()
            food_tonnes = round(float(m[m["Crop_Year"] == latest_yr]["Production"].mean()), 2)

    return {
        "water_storage_percent": water_pct,
        "electricity_generation_gwh": elec_gen_gwh,
        "electricity_estimated_demand_gwh": elec_est_demand_gwh,
        "food_production_tons": food_tonnes,
    }


def _serialize_simulation(record):
    inp = record.input_parameters or {}
    out = record.simulation_output or {}
    return {
        "id": record.id,
        "scenario_name": record.scenario_name,
        "region": record.region,
        "water_delta_percent": inp.get("water_delta_percent", 0.0),
        "electricity_delta_percent": inp.get("electricity_delta_percent", 0.0),
        "food_delta_percent": inp.get("food_delta_percent", 0.0),
        "input_parameters": inp,
        "baseline_metrics": out.get("baseline_metrics", {}),
        "simulated_metrics": out.get("simulated_metrics", {}),
        "cascading_impacts": out.get("cascading_impacts", []),
        "explanation": out.get("explanation", ""),
        "status": out.get("status", "Completed"),
        "is_hypothetical": True,
        "created_by": record.created_by,
        "created_at": record.created_at.isoformat() if record.created_at else None,
        "disclaimer": (
            "Hypothetical Scenario Estimate: Uses real baseline data and configured dependency "
            "weights for sensitivity exploration. NOT an actual ML forecast."
        ),
    }


def run_scenario_simulation(
    region,
    scenario_name,
    water_delta_percent=0.0,
    electricity_delta_percent=0.0,
    food_delta_percent=0.0,
    user_id=None,
):
    if not region:
        raise ValueError("region is required.")

    baseline = _get_real_baselines(region)
    if baseline["water_storage_percent"] is None and baseline["electricity_estimated_demand_gwh"] is None:
        raise ValueError(
            f"No baseline water or electricity dataset records found for '{region}'. "
            "Select a state covered by the datasets (e.g., Karnataka, Maharashtra, Tamil Nadu)."
        )

    w_delta = float(water_delta_percent)
    e_delta = float(electricity_delta_percent)
    f_delta = float(food_delta_percent)

    graph = build_dependency_graph()
    weight_map = {(e["source"], e["target"]): e["weight"] for e in graph["edges"]}

    w_e_weight = weight_map.get(("water", "electricity"), 0.65)
    e_w_weight = weight_map.get(("electricity", "water"), 0.55)
    w_f_weight = weight_map.get(("water", "food"), 0.80)

    elec_stress = -e_delta * 0.5
    effective_water_pct = round(w_delta + (elec_stress * e_w_weight * 0.35), 2)
    effective_elec_pct = round(e_delta + (-w_delta * w_e_weight * 0.30), 2)
    effective_food_pct = round(f_delta + (w_delta * w_f_weight * 0.45), 2)

    w_base = baseline["water_storage_percent"]
    e_base = baseline["electricity_estimated_demand_gwh"]
    f_base = baseline["food_production_tons"]

    w_sim = round(max(0.0, min(100.0, w_base * (1 + effective_water_pct / 100.0))), 2) if w_base is not None else None
    e_sim = round(max(0.0, e_base * (1 + effective_elec_pct / 100.0)), 2) if e_base is not None else None
    f_sim = round(max(0.0, f_base * (1 + effective_food_pct / 100.0)), 2) if f_base is not None else None

    e_gen = baseline["electricity_generation_gwh"]
    w_thresh = get_threshold_config("water", "storage_percent", region=region, unit_override="%")
    e_thresh = get_threshold_config(
        "electricity",
        "demand_gwh",
        region=region,
        dynamic_baseline=e_gen if (e_gen and e_gen > 0) else None,
        unit_override="GWh",
    )
    f_thresh = get_threshold_config(
        "food",
        "production_tonnes",
        region=region,
        dynamic_baseline=f_base if (f_base and f_base > 0) else None,
        unit_override="Tonnes",
    )

    w_eval = classify_value(w_sim, w_thresh, "Simulated Water Storage", region)
    e_eval = classify_value(e_sim, e_thresh, "Simulated Electricity Demand", region)
    f_eval = classify_value(f_sim, f_thresh, "Simulated Food Production", region)

    w_risk = "Critical" if w_eval["severity"] == "CRITICAL" else ("Warning" if w_eval["severity"] == "WARNING" else "Safe") if w_sim is not None else "Unavailable"
    e_risk = "Critical" if e_eval["severity"] == "CRITICAL" else ("Warning" if e_eval["severity"] == "WARNING" else "Safe") if e_sim is not None else "Unavailable"
    f_risk = "Critical" if f_eval["severity"] == "CRITICAL" else ("Warning" if f_eval["severity"] == "WARNING" else "Safe") if f_sim is not None else "Unavailable"

    cascading = [
        {
            "resource": "Water Storage",
            "baseline": w_base,
            "simulated": w_sim,
            "unit": "%",
            "net_change_percent": effective_water_pct,
            "danger_threshold": w_thresh["danger_threshold"],
            "warning_threshold": w_thresh["warning_threshold"],
            "severity": w_eval["severity"],
            "threshold_explanation": w_eval["explanation"],
            "risk_indicator": w_risk,
        },
        {
            "resource": "Electricity Est. Demand",
            "baseline": e_base,
            "simulated": e_sim,
            "unit": "GWh",
            "net_change_percent": effective_elec_pct,
            "danger_threshold": e_thresh["danger_threshold"],
            "warning_threshold": e_thresh["warning_threshold"],
            "severity": e_eval["severity"],
            "threshold_explanation": e_eval["explanation"],
            "risk_indicator": e_risk,
        },
        {
            "resource": "Food Production",
            "baseline": f_base,
            "simulated": f_sim,
            "unit": "Tonnes",
            "net_change_percent": effective_food_pct,
            "danger_threshold": f_thresh["danger_threshold"],
            "warning_threshold": f_thresh["warning_threshold"],
            "severity": f_eval["severity"],
            "threshold_explanation": f_eval["explanation"],
            "risk_indicator": f_risk,
        },
    ]

    explanation = (
        f"Applied Water shock ({w_delta}%), Electricity demand shock ({e_delta}%), and Food sensitivity ({f_delta}%) "
        f"using configured dependency weights (Water→Elec={w_e_weight}, Elec→Water={e_w_weight}, Water→Food={w_f_weight}). "
        f"Net Water change: {effective_water_pct}%, Net Electricity demand change: {effective_elec_pct}%."
    )

    input_params = {
        "water_delta_percent": w_delta,
        "electricity_delta_percent": e_delta,
        "food_delta_percent": f_delta,
    }
    sim_output = {
        "baseline_metrics": baseline,
        "simulated_metrics": {
            "water_storage_percent": w_sim,
            "electricity_estimated_demand_gwh": e_sim,
            "food_production_tons": f_sim,
        },
        "cascading_impacts": cascading,
        "explanation": explanation,
        "status": "Completed",
    }

    record = SimulationResult(
        scenario_name=scenario_name or f"{region} Scenario",
        region=region,
        input_parameters=input_params,
        simulation_output=sim_output,
        created_by=user_id,
    )
    db.session.add(record)
    db.session.commit()
    return _serialize_simulation(record)


def list_simulations(limit=30):
    rows = SimulationResult.query.order_by(SimulationResult.created_at.desc()).limit(limit).all()
    return [_serialize_simulation(r) for r in rows]
