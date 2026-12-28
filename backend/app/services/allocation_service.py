"""Transparent Rule-Based Smart Resource Allocation Engine (Part 3).

Aligns with `resourcetwin_db.allocation_plans` columns:
id, region, resource_type, current_allocation, recommended_allocation, unit,
recommendation_reason, status ('pending'|'approved'|'rejected'), created_by, reviewed_by, created_at, reviewed_at.
"""

import os
import pandas as pd
from flask import current_app
from app.models import db, Prediction, AllocationPlan
from app.utils.thresholds import ALLOCATION_PRIORITIES


def _get_baseline_supply_and_demand(region, resource_type):
    proc_dir = current_app.config.get("MINI_PROJECT_PROCESSED_DIR", "")

    if resource_type == "water":
        wda_csv = os.path.join(proc_dir, "water_demand_availability.csv")
        avail_mcm = None
        demand_mcm = None
        if os.path.isfile(wda_csv):
            df = pd.read_csv(wda_csv)
            m = df[df["State"].astype(str).str.lower() == region.lower()]
            if not m.empty:
                r = m.sort_values("Year").iloc[-1]
                avail_mcm = round(float(r["Total_Storage"]) * 1000.0, 2)
                demand_mcm = round(float(r["Estimated_Water_Demand_MCM_Year"]), 2)
        if avail_mcm is None:
            latest_w = (
                Prediction.query.filter_by(resource_type="water", region=region)
                .order_by(Prediction.created_at.desc())
                .first()
            )
            if latest_w:
                avail_mcm = round(float(latest_w.predicted_value) * 1000.0, 2)
        return avail_mcm, demand_mcm, "MCM"

    if resource_type == "electricity":
        eds_csv = os.path.join(proc_dir, "electricity_demand_supply_analysis.csv")
        gen_gwh = None
        demand_gwh = None
        if os.path.isfile(eds_csv):
            df = pd.read_csv(eds_csv)
            m = df[df["State"].astype(str).str.lower() == region.lower()]
            if not m.empty:
                r = m.sort_values("Year").iloc[-1]
                gen_gwh = round(float(r["Electricity_Generation_GWh"]), 2)
                demand_gwh = round(float(r["Estimated_Electricity_Demand_GWh"]), 2)
        if gen_gwh is None:
            latest_e = (
                Prediction.query.filter_by(resource_type="electricity", region=region)
                .order_by(Prediction.created_at.desc())
                .first()
            )
            if latest_e:
                gen_gwh = round(float(latest_e.predicted_value), 2)
        return gen_gwh, demand_gwh, "GWh"

    # Food baseline from agriculture_features.csv or predictions
    ag_csv = os.path.join(proc_dir, "agriculture", "agriculture_features.csv")
    if os.path.isfile(ag_csv):
        ag_df = pd.read_csv(ag_csv, usecols=["State_Name", "Crop_Year", "Production"])
        m = ag_df[ag_df["State_Name"].astype(str).str.lower() == region.lower()]
        if not m.empty:
            latest_yr = m["Crop_Year"].max()
            avail_tonnes = round(float(m[m["Crop_Year"] == latest_yr]["Production"].mean()), 2)
            demand_tonnes = round(avail_tonnes * 1.05, 2)
            return avail_tonnes, demand_tonnes, "Tonnes"

    latest_f = (
        Prediction.query.filter_by(resource_type="food", region=region)
        .order_by(Prediction.created_at.desc())
        .first()
    )
    if latest_f:
        avail_tonnes = round(float(latest_f.predicted_value), 2)
        return avail_tonnes, round(avail_tonnes * 1.05, 2), "Tonnes"

    return None, None, "Tonnes"


def _compute_sector_breakdown(avail, demand, resource):
    sectors = ALLOCATION_PRIORITIES[resource]
    deficit_ratio = (demand - avail) / avail if avail > 0 else 0.0
    if deficit_ratio > 0.05:
        weights_current = [0.25, 0.30, 0.25, 0.20]
    else:
        weights_current = [0.28, 0.32, 0.22, 0.18]
    weights_proposed = [s["min_share"] for s in sectors]
    current_alloc = {s["sector"]: round(avail * weights_current[i], 2) for i, s in enumerate(sectors)}
    proposed_alloc = {s["sector"]: round(avail * weights_proposed[i], 2) for i, s in enumerate(sectors)}
    return current_alloc, proposed_alloc, deficit_ratio


def _serialize_plan(plan, demand_override=None, source_note=None):
    avail = float(plan.current_allocation or 0.0)
    rec = float(plan.recommended_allocation or 0.0)
    unit = plan.unit or ("MCM" if plan.resource_type == "water" else ("GWh" if plan.resource_type == "electricity" else "Tons"))
    demand = demand_override if demand_override is not None else rec
    current_sectors, proposed_sectors, deficit_ratio = _compute_sector_breakdown(avail, demand, plan.resource_type)
    surplus_or_gap = round(avail - demand, 2)
    coverage_pct = round(min(100.0, (avail / demand) * 100.0), 1) if demand > 0 else 100.0

    return {
        "id": plan.id,
        "region": plan.region,
        "resource_type": plan.resource_type,
        "current_availability": avail,
        "predicted_demand": demand,
        "current_allocation": plan.current_allocation,
        "recommended_allocation": plan.recommended_allocation,
        "surplus_or_shortage": surplus_or_gap,
        "demand_coverage_percent": coverage_pct,
        "unit": unit,
        "current_sectors": current_sectors,
        "proposed_sectors": proposed_sectors,
        "reason": plan.recommendation_reason,
        "recommendation_reason": plan.recommendation_reason,
        "expected_impact": (
            f"Demand coverage {coverage_pct}% ({'surplus' if surplus_or_gap >= 0 else 'shortfall'} of "
            f"{abs(surplus_or_gap)} {unit}); priority sectors protected."
        ),
        "priority_level": "High" if deficit_ratio > 0.15 else ("Medium" if deficit_ratio > 0.05 else "Low"),
        "status": plan.status,
        "source_note": source_note,
        "created_by": plan.created_by,
        "reviewed_by": plan.reviewed_by,
        "created_at": plan.created_at.isoformat() if plan.created_at else None,
        "reviewed_at": plan.reviewed_at.isoformat() if plan.reviewed_at else None,
    }


def generate_allocation_recommendation(region, resource_type, user_id=None, override_availability=None, override_demand=None):
    resource = (resource_type or "").lower()
    if resource not in ALLOCATION_PRIORITIES:
        raise ValueError("resource_type must be 'water', 'electricity', or 'food'.")
    if not region:
        raise ValueError("region is required.")

    base_avail, base_demand, unit = _get_baseline_supply_and_demand(region, resource)
    avail = float(override_availability) if override_availability is not None else base_avail
    demand = float(override_demand) if override_demand is not None else base_demand

    if avail is None or demand is None:
        if resource == "food":
            raise ValueError(
                "No baseline Food records found for this region. Provide both Availability Override "
                "and Predicted Demand Override to compute a Food allocation plan."
            )
        raise ValueError(
            f"No baseline availability or demand data found for {resource} in '{region}'. "
            "Select a covered state or provide explicit Availability and Demand overrides."
        )

    sectors = ALLOCATION_PRIORITIES[resource]
    deficit_ratio = (demand - avail) / avail if avail > 0 else 0.0
    recommended_total = round(min(avail, demand) if avail < demand else min(avail, demand * 1.05), 2)

    if deficit_ratio > 0.05:
        reason = (
            f"Demand ({demand} {unit}) exceeds available {resource} ({avail} {unit}) by "
            f"{round(demand - avail, 2)} {unit} ({round(deficit_ratio * 100, 1)}%). "
            f"Prioritizing {sectors[0]['sector']} and {sectors[1]['sector']}."
        )
    else:
        reason = (
            f"Available {resource} ({avail} {unit}) covers demand ({demand} {unit}). "
            f"Allocating {recommended_total} {unit} across priority sectors while preserving reserve buffer."
        )

    source_note = "Dataset/Model-backed calculation"

    # Prevent duplicate pending record on repeated clicks with identical parameters
    existing = AllocationPlan.query.filter_by(
        region=region,
        resource_type=resource,
        current_allocation=round(avail, 2),
        recommended_allocation=recommended_total,
        status="pending",
    ).first()
    if existing:
        return _serialize_plan(existing, demand_override=round(demand, 2), source_note=source_note)

    plan = AllocationPlan(
        region=region,
        resource_type=resource,
        current_allocation=round(avail, 2),
        recommended_allocation=recommended_total,
        unit=unit,
        recommendation_reason=reason,
        status="pending",
        created_by=user_id,
    )
    db.session.add(plan)
    db.session.commit()
    return _serialize_plan(plan, demand_override=round(demand, 2), source_note=source_note)


def list_allocation_plans(limit=50):
    rows = AllocationPlan.query.order_by(AllocationPlan.created_at.desc()).limit(limit).all()
    return [_serialize_plan(p) for p in rows]
