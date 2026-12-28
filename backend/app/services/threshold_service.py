"""Configurable Resource-Specific Danger Threshold Service (Phase 9A).

Supports exactly three visual severity levels for graphs & indicators:
- SAFE (green)
- WARNING (orange)
- CRITICAL (red)

Direction-aware:
- 'below': lower values are dangerous (Water storage/availability, Food production)
- 'above': higher values are dangerous (Electricity demand vs capacity, Consumption, Cost)
"""

from app.models import db, ResourceThreshold

DEFAULT_THRESHOLDS = [
    {
        "resource_type": "water",
        "metric_key": "storage_bcm",
        "region": "All Regions",
        "direction": "below",
        "danger_threshold": 0.40,
        "warning_threshold": 0.70,
        "unit": "BCM",
        "description": "Minimum safe reservoir live storage (BCM) before water shortage risk escalates.",
    },
    {
        "resource_type": "water",
        "metric_key": "storage_percent",
        "region": "All Regions",
        "direction": "below",
        "danger_threshold": 40.0,
        "warning_threshold": 60.0,
        "unit": "%",
        "description": "Minimum safe reservoir storage percentage relative to Live Capacity (FRL).",
    },
    {
        "resource_type": "electricity",
        "metric_key": "generation_gwh",
        "region": "All Regions",
        "direction": "below",
        "danger_threshold": 20000.0,
        "warning_threshold": 40000.0,
        "unit": "GWh",
        "description": "Minimum safe annual electricity generation floor; customized per state dynamically when state history exists.",
    },
    {
        "resource_type": "electricity",
        "metric_key": "demand_gwh",
        "region": "All Regions",
        "direction": "above",
        "danger_threshold": 100000.0,
        "warning_threshold": 85000.0,
        "unit": "GWh",
        "description": "Electricity demand ceiling relative to available state generation capacity.",
    },
    {
        "resource_type": "food",
        "metric_key": "production_tonnes",
        "region": "All Regions",
        "direction": "below",
        "danger_threshold": 50000.0,
        "warning_threshold": 80000.0,
        "unit": "Tonnes",
        "description": "Minimum safe crop production level; dynamically adjusted to 75%/90% of crop-region historical average when available.",
    },
    {
        "resource_type": "consumption",
        "metric_key": "utilization_percent",
        "region": "All Regions",
        "direction": "above",
        "danger_threshold": 92.0,
        "warning_threshold": 80.0,
        "unit": "%",
        "description": "Maximum safe resource utilization percentage before overload/depletion risk.",
    },
    {
        "resource_type": "cost",
        "metric_key": "monthly_budget_inr",
        "region": "All Regions",
        "direction": "above",
        "danger_threshold": 250000.0,
        "warning_threshold": 180000.0,
        "unit": "INR",
        "description": "Configurable budget ceiling for estimated resource costs (INR).",
    },
]


def seed_default_thresholds():
    """Insert default configurable thresholds only if missing (non-destructive)."""
    created = 0
    for cfg in DEFAULT_THRESHOLDS:
        exists = ResourceThreshold.query.filter_by(
            resource_type=cfg["resource_type"],
            metric_key=cfg["metric_key"],
            region=cfg["region"],
        ).first()
        if not exists:
            db.session.add(ResourceThreshold(**cfg))
            created += 1
    if created:
        db.session.commit()


def get_threshold_config(resource_type, metric_key, region="All Regions", dynamic_baseline=None, unit_override=None):
    """Retrieve MySQL-configured threshold, optionally scaling relative to a real baseline
    (e.g., reservoir FRL capacity or crop historical average) so every region gets meaningful limits.
    """
    seed_default_thresholds()
    row = ResourceThreshold.query.filter_by(
        resource_type=resource_type, metric_key=metric_key, region=region
    ).first()
    if not row:
        row = ResourceThreshold.query.filter_by(
            resource_type=resource_type, metric_key=metric_key, region="All Regions"
        ).first()

    if row:
        cfg = row.to_dict()
    else:
        cfg = {
            "resource_type": resource_type,
            "metric_key": metric_key,
            "region": region or "All Regions",
            "direction": "above" if resource_type in ("cost", "consumption") else "below",
            "danger_threshold": 40.0,
            "warning_threshold": 60.0,
            "unit": unit_override or "",
            "description": "Default safety limit.",
        }

    # If a regional/reservoir dynamic baseline is supplied and user didn't override for this exact region
    if dynamic_baseline is not None and dynamic_baseline > 0 and (not row or row.region == "All Regions"):
        if resource_type == "water" and metric_key == "storage_bcm":
            # 35% of FRL = danger, 55% of FRL = warning
            cfg["danger_threshold"] = round(dynamic_baseline * 0.35, 4)
            cfg["warning_threshold"] = round(dynamic_baseline * 0.55, 4)
            cfg["description"] = f"Dynamic threshold: 35% (danger) / 55% (warning) of {round(dynamic_baseline, 3)} BCM live capacity (FRL)."
            cfg["is_dynamic"] = True
        elif resource_type == "electricity" and metric_key == "generation_gwh":
            # 75% of state's historical average = danger, 90% = warning
            cfg["danger_threshold"] = round(dynamic_baseline * 0.75, 2)
            cfg["warning_threshold"] = round(dynamic_baseline * 0.90, 2)
            cfg["description"] = f"Dynamic threshold: 75% (danger) / 90% (warning) of historical avg ({round(dynamic_baseline, 1)} GWh)."
            cfg["is_dynamic"] = True
        elif resource_type == "food" and metric_key == "production_tonnes":
            # 75% of crop-region historical average = danger, 90% = warning
            cfg["danger_threshold"] = round(dynamic_baseline * 0.75, 2)
            cfg["warning_threshold"] = round(dynamic_baseline * 0.90, 2)
            cfg["description"] = f"Dynamic threshold: 75% (danger) / 90% (warning) of historical crop avg ({round(dynamic_baseline, 1)} Tonnes)."
            cfg["is_dynamic"] = True
        elif resource_type == "electricity" and metric_key == "demand_gwh":
            # 100% of available generation = danger, 85% = warning
            cfg["danger_threshold"] = round(dynamic_baseline * 1.0, 2)
            cfg["warning_threshold"] = round(dynamic_baseline * 0.85, 2)
            cfg["description"] = f"Dynamic threshold: demand exceeding 100% (danger) / 85% (warning) of available generation ({round(dynamic_baseline, 1)} GWh)."
            cfg["is_dynamic"] = True

    if unit_override:
        cfg["unit"] = unit_override
    return cfg


def classify_value(value, threshold_cfg, resource_label=None, region=None, date_label=None):
    """Classify a numeric prediction/observation strictly as SAFE, WARNING, or CRITICAL."""
    if value is None:
        return {
            "severity": "SAFE",
            "color": "#10B981",
            "is_danger": False,
            "is_warning": False,
            "difference": None,
            "explanation": "No numeric value available for threshold evaluation.",
        }

    val = float(value)
    danger = float(threshold_cfg["danger_threshold"])
    warning = float(threshold_cfg["warning_threshold"])
    direction = threshold_cfg.get("direction", "below")
    unit = threshold_cfg.get("unit", "")
    diff = round(val - danger, 4)
    label = resource_label or threshold_cfg.get("resource_type", "Resource").title()
    reg = region or threshold_cfg.get("region", "All Regions")
    when = f" on {date_label}" if date_label else ""

    if direction == "below":
        if val < danger:
            sev, color = "CRITICAL", "#EF4444"
            msg = f"{label} in {reg}{when} ({val} {unit}) is {abs(diff)} {unit} BELOW the danger threshold ({danger} {unit})."
        elif val < warning:
            sev, color = "WARNING", "#F97316"
            msg = f"{label} in {reg}{when} ({val} {unit}) is approaching the danger threshold ({danger} {unit}; warning below {warning} {unit})."
        else:
            sev, color = "SAFE", "#10B981"
            msg = f"{label} in {reg}{when} ({val} {unit}) is safely above the warning limit ({warning} {unit})."
    else:
        if val > danger:
            sev, color = "CRITICAL", "#EF4444"
            msg = f"{label} in {reg}{when} ({val} {unit}) exceeds the danger threshold ({danger} {unit}) by {abs(diff)} {unit}."
        elif val > warning:
            sev, color = "WARNING", "#F97316"
            msg = f"{label} in {reg}{when} ({val} {unit}) is approaching the danger threshold ({danger} {unit}; warning above {warning} {unit})."
        else:
            sev, color = "SAFE", "#10B981"
            msg = f"{label} in {reg}{when} ({val} {unit}) is safely below the warning limit ({warning} {unit})."

    return {
        "severity": sev,
        "color": color,
        "is_danger": sev == "CRITICAL",
        "is_warning": sev == "WARNING",
        "danger_threshold": danger,
        "warning_threshold": warning,
        "difference": diff,
        "unit": unit,
        "explanation": msg,
    }


def annotate_series_with_danger(series, threshold_cfg, resource_label, region):
    """Attach threshold line metadata and per-point severity evaluation to a chart series."""
    annotated = []
    danger_points = []
    warning_points = []

    for pt in series:
        val = pt.get("predicted") if pt.get("predicted") is not None else pt.get("actual")
        is_future = pt.get("actual") is None and pt.get("predicted") is not None
        eval_res = classify_value(
            val,
            threshold_cfg,
            resource_label=resource_label,
            region=region,
            date_label=pt.get("label") or pt.get("date"),
        )
        enriched = {
            **pt,
            "danger_threshold": threshold_cfg["danger_threshold"],
            "warning_threshold": threshold_cfg["warning_threshold"],
            "severity": eval_res["severity"],
            "severity_color": eval_res["color"],
            "is_danger": eval_res["is_danger"],
            "is_warning": eval_res["is_warning"],
            "is_future": is_future,
            "threshold_diff": eval_res["difference"],
            "threshold_explanation": eval_res["explanation"],
        }
        annotated.append(enriched)
        if is_future and eval_res["is_danger"]:
            danger_points.append(enriched)
        elif is_future and eval_res["is_warning"]:
            warning_points.append(enriched)

    overall_sev = "CRITICAL" if danger_points else ("WARNING" if warning_points else "SAFE")
    # If historical points are safe and future points empty, check last point
    if not danger_points and not warning_points and annotated:
        last_sev = annotated[-1].get("severity", "SAFE")
        overall_sev = last_sev

    return {
        "series": annotated,
        "threshold": threshold_cfg,
        "danger_summary": {
            "overall_severity": overall_sev,
            "danger_count": len(danger_points),
            "warning_count": len(warning_points),
            "danger_dates": [p.get("label") for p in danger_points],
            "warning_dates": [p.get("label") for p in warning_points],
            "message": (
                f"{len(danger_points)} forecast point(s) cross the danger threshold ({threshold_cfg['danger_threshold']} {threshold_cfg['unit']})."
                if danger_points
                else (
                    f"{len(warning_points)} forecast point(s) approach the warning zone ({threshold_cfg['warning_threshold']} {threshold_cfg['unit']})."
                    if warning_points
                    else f"All forecast values remain within SAFE limits ({threshold_cfg['direction']} {threshold_cfg['danger_threshold']} {threshold_cfg['unit']})."
                )
            ),
        },
    }


def list_all_thresholds():
    seed_default_thresholds()
    rows = ResourceThreshold.query.order_by(ResourceThreshold.resource_type.asc(), ResourceThreshold.metric_key.asc()).all()
    return [r.to_dict() for r in rows]


def upsert_threshold(resource_type, metric_key, region, danger_threshold, warning_threshold, direction=None, unit=None, description=None, user_id=None):
    valid_resources = ("water", "electricity", "food", "consumption", "cost")
    if resource_type not in valid_resources:
        raise ValueError(f"resource_type must be one of {valid_resources}.")
    danger_val = float(danger_threshold)
    warning_val = float(warning_threshold)
    reg = (region or "All Regions").strip()

    row = ResourceThreshold.query.filter_by(
        resource_type=resource_type, metric_key=metric_key, region=reg
    ).first()
    if row:
        row.danger_threshold = danger_val
        row.warning_threshold = warning_val
        if direction in ("below", "above"):
            row.direction = direction
        if unit:
            row.unit = unit
        if description is not None:
            row.description = description
        row.updated_by = user_id
    else:
        row = ResourceThreshold(
            resource_type=resource_type,
            metric_key=metric_key,
            region=reg,
            direction=direction if direction in ("below", "above") else ("above" if resource_type in ("cost", "consumption") else "below"),
            danger_threshold=danger_val,
            warning_threshold=warning_val,
            unit=unit or "",
            description=description,
            updated_by=user_id,
        )
        db.session.add(row)
    db.session.commit()
    return row.to_dict()
