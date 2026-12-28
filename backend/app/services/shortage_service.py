"""Rule-based Shortage Detection and Early Warning Module (Objective 4).

Supports 4 risk levels: low, medium, high, critical.
Prevents duplicate active alerts for the same prediction/event.
Food alerts remain unavailable until valid Food data and predictions exist.
"""

from datetime import date, timedelta
from app.models import db, ShortageAlert
from app.utils.thresholds import SHORTAGE_THRESHOLDS
from app.services.notification_service import create_notification


def _persist_shortage_alert(resource_type, region, risk, message, prediction_id=None, expected_date=None):
    if risk not in ("critical", "high", "medium"):
        return None
    exp_date = expected_date or (date.today() + timedelta(days=7))

    # Avoid duplicate alerts for the same prediction or active (resource, region, date, risk) event
    if prediction_id is not None:
        existing_pred = ShortageAlert.query.filter_by(prediction_id=prediction_id).first()
        if existing_pred:
            return existing_pred

    existing_event = ShortageAlert.query.filter_by(
        resource_type=resource_type,
        region=region,
        risk_level=risk,
        expected_date=exp_date,
        status="active",
    ).first()
    if existing_event:
        return existing_event

    alert = ShortageAlert(
        resource_type=resource_type,
        region=region,
        risk_level=risk,
        alert_message=message,
        expected_date=exp_date,
        status="active",
        prediction_id=prediction_id,
    )
    db.session.add(alert)
    db.session.commit()
    if risk in ("critical", "high"):
        create_notification(
            category="shortage",
            severity="CRITICAL" if risk == "critical" else "WARNING",
            title=f"{resource_type.title()} Shortage Alert ({risk.upper()}): {region}",
            message=message,
            resource_type=resource_type,
            region=region,
        )
    return alert


def evaluate_water_shortage(
    region, storage_percent, period_label, persist_alert=False, prediction_id=None, expected_date=None
):
    cfg = SHORTAGE_THRESHOLDS["water"]
    if storage_percent is None:
        return {
            "risk_level": "low",
            "estimated_shortage": "Insufficient capacity baseline",
            "recommended_warning": "Verify reservoir live capacity records.",
            "explanation": "No storage percentage available to evaluate against configured thresholds.",
        }

    if storage_percent < 25.0:
        risk = "critical"
        deficit = round(cfg["target_safe_level"] - storage_percent, 1)
        shortage_str = f"{deficit}% below safe reserve target ({cfg['target_safe_level']}%)"
        warning = "Trigger emergency water rationing and restrict non-essential agricultural releases."
        explanation = f"Storage ({storage_percent}%) is critically low (< 25.0%)."
    elif storage_percent < cfg["high_risk_below"]:
        risk = "high"
        deficit = round(cfg["target_safe_level"] - storage_percent, 1)
        shortage_str = f"{deficit}% below safe reserve target ({cfg['target_safe_level']}%)"
        warning = "Initiate reservoir conservation and prioritize drinking water supply."
        explanation = f"Storage ({storage_percent}%) is below High Risk threshold ({cfg['high_risk_below']}%)."
    elif storage_percent < cfg["medium_risk_below"]:
        risk = "medium"
        deficit = round(cfg["target_safe_level"] - storage_percent, 1)
        shortage_str = f"{deficit}% below safe reserve target ({cfg['target_safe_level']}%)"
        warning = "Monitor agricultural irrigation drawdowns and prepare contingency storage."
        explanation = f"Storage ({storage_percent}%) is below Medium Risk threshold ({cfg['medium_risk_below']}%)."
    else:
        risk = "low"
        shortage_str = "0% deficit (within safe operating reserve)"
        warning = "Maintain standard reservoir release schedule."
        explanation = f"Storage ({storage_percent}%) exceeds Medium Risk threshold ({cfg['medium_risk_below']}%)."

    if persist_alert:
        _persist_shortage_alert(
            "water",
            region,
            risk,
            f"[{period_label}] {explanation} Recommended action: {warning}",
            prediction_id=prediction_id,
            expected_date=expected_date,
        )

    return {
        "risk_level": risk,
        "estimated_shortage": shortage_str,
        "recommended_warning": warning,
        "explanation": explanation,
    }


def evaluate_electricity_shortage(
    location,
    predicted_demand_mw,
    supply_capacity_mw,
    period_label,
    persist_alert=False,
    prediction_id=None,
    expected_date=None,
):
    cfg = SHORTAGE_THRESHOLDS["electricity"]
    if predicted_demand_mw is None or not supply_capacity_mw:
        return {
            "risk_level": "low",
            "estimated_shortage": "Insufficient capacity baseline",
            "recommended_warning": "Verify grid supply capacity records.",
            "explanation": "Generation or capacity data missing for threshold evaluation.",
        }

    utilization = round((predicted_demand_mw / supply_capacity_mw) * 100.0, 1)
    if utilization >= 100.0:
        risk = "critical"
        gap = round(max(0.0, predicted_demand_mw - supply_capacity_mw * 0.85), 1)
        shortage_str = f"{gap} MW reserve margin deficit ({utilization}% capacity utilization)"
        warning = "Activate emergency reserve imports and enforce immediate peak load management."
        explanation = f"Estimated utilization ({utilization}%) reaches or exceeds 100% installed capacity."
    elif utilization >= cfg["high_utilization_above"]:
        risk = "high"
        gap = round(max(0.0, predicted_demand_mw - supply_capacity_mw * 0.85), 1)
        shortage_str = f"{gap} MW reserve margin shortfall ({utilization}% capacity utilization)"
        warning = "Activate peaking power units and schedule industrial load shifting."
        explanation = f"Utilization ({utilization}%) meets/exceeds High Risk threshold ({cfg['high_utilization_above']}%)."
    elif utilization >= cfg["medium_utilization_above"]:
        risk = "medium"
        gap = round(max(0.0, predicted_demand_mw - supply_capacity_mw * 0.85), 1)
        shortage_str = f"{gap} MW tight reserve margin ({utilization}% capacity utilization)"
        warning = "Prepare standby generation and monitor peak-hour feeders."
        explanation = f"Utilization ({utilization}%) exceeds Medium Risk threshold ({cfg['medium_utilization_above']}%)."
    else:
        risk = "low"
        shortage_str = f"0 MW deficit ({utilization}% capacity utilization)"
        warning = "Normal grid dispatch operations."
        explanation = f"Utilization ({utilization}%) maintains safe reserve margin."

    if persist_alert:
        _persist_shortage_alert(
            "electricity",
            location,
            risk,
            f"[{period_label}] {explanation} Recommended action: {warning}",
            prediction_id=prediction_id,
            expected_date=expected_date,
        )

    return {
        "risk_level": risk,
        "utilization_percent": utilization,
        "estimated_shortage": shortage_str,
        "recommended_warning": warning,
        "explanation": explanation,
    }


def evaluate_food_shortage(
    region,
    crop_name,
    predicted_tons,
    baseline_avg_tons,
    period_label,
    persist_alert=False,
    prediction_id=None,
    expected_date=None,
):
    cfg = SHORTAGE_THRESHOLDS["food"]
    if predicted_tons is None or not baseline_avg_tons:
        return {
            "risk_level": "low",
            "estimated_shortage": "Insufficient crop baseline",
            "recommended_warning": "Ensure historical crop production baseline is available.",
            "explanation": "Baseline production missing for shortage evaluation.",
        }

    diff_pct = round(((predicted_tons - baseline_avg_tons) / baseline_avg_tons) * 100.0, 1)
    if diff_pct <= -25.0:
        risk = "critical"
        deficit = round(baseline_avg_tons - predicted_tons, 1)
        shortage_str = f"{deficit} Tonnes below baseline ({diff_pct}%)"
        warning = f"Trigger emergency {crop_name} buffer stock release and regional procurement."
        explanation = f"Projected {crop_name} production ({diff_pct}%) is critically below baseline (<= -25%)."
    elif diff_pct <= cfg["high_deficit_below_percent"]:
        risk = "high"
        deficit = round(baseline_avg_tons - predicted_tons, 1)
        shortage_str = f"{deficit} Tonnes below baseline ({diff_pct}%)"
        warning = f"Release regional {crop_name} buffer stocks and diversify supply."
        explanation = f"Projected {crop_name} production ({diff_pct}%) breaches High Risk deficit ({cfg['high_deficit_below_percent']}%)."
    elif diff_pct <= cfg["medium_deficit_below_percent"]:
        risk = "medium"
        deficit = round(baseline_avg_tons - predicted_tons, 1)
        shortage_str = f"{deficit} Tonnes below baseline ({diff_pct}%)"
        warning = f"Monitor {crop_name} storage reserves and prepare contingency distribution."
        explanation = f"Projected {crop_name} production ({diff_pct}%) breaches Medium Risk deficit ({cfg['medium_deficit_below_percent']}%)."
    else:
        risk = "low"
        shortage_str = f"0 Tonnes deficit ({'+' if diff_pct > 0 else ''}{diff_pct}% vs baseline)"
        warning = "Normal agricultural supply and distribution."
        explanation = f"Projected {crop_name} production ({diff_pct}%) is within safe baseline range."

    if persist_alert:
        _persist_shortage_alert(
            "food",
            region,
            risk,
            f"[{period_label} - {crop_name}] {explanation} Recommended action: {warning}",
            prediction_id=prediction_id,
            expected_date=expected_date,
        )

    return {
        "risk_level": risk,
        "estimated_shortage": shortage_str,
        "recommended_warning": warning,
        "explanation": explanation,
    }
