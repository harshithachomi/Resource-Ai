"""Statistical Anomaly Detection Service (Phase 11).

Uses real Z-score deviation checks across Water, Electricity, and Food datasets
stored on disk. Persists genuine anomalies in `anomaly_records` (no fake alerts).
"""

import os
from datetime import datetime
import numpy as np
import pandas as pd
from flask import current_app
from app.models import db, AnomalyRecord
from app.services.notification_service import create_notification


def _persist_anomaly(resource_type, region, entity_label, value, mean, std, z_score, unit, severity, det_date, explanation):
    existing = AnomalyRecord.query.filter_by(
        resource_type=resource_type,
        region=region,
        entity_label=entity_label,
        detection_date=det_date,
    ).first()
    if existing:
        return existing
    rec = AnomalyRecord(
        resource_type=resource_type,
        region=region,
        entity_label=entity_label,
        detected_value=round(float(value), 4),
        baseline_mean=round(float(mean), 4),
        baseline_std=round(float(std), 4),
        z_score=round(float(z_score), 2),
        unit=unit,
        severity=severity,
        detection_date=det_date,
        explanation=explanation,
    )
    db.session.add(rec)
    db.session.commit()
    if severity == "CRITICAL":
        create_notification(
            category="anomaly",
            severity="CRITICAL",
            title=f"{resource_type.title()} Anomaly: {region}",
            message=explanation,
            resource_type=resource_type,
            region=region,
        )
    return rec


def run_anomaly_scan(z_threshold=2.5):
    """Scan real Water, Electricity, and Food CSVs for statistically unusual observations."""
    proc_dir = current_app.config.get("MINI_PROJECT_PROCESSED_DIR", "")
    found = []

    # 1. Water anomalies (per-reservoir sudden storage drops/spikes)
    w_csv = os.path.join(proc_dir, "water_with_states.csv")
    if os.path.isfile(w_csv):
        df = pd.read_csv(w_csv).dropna(subset=["Reservoir_name", "Storage", "Date"])
        recent = df.sort_values("Date").groupby("Reservoir_name").tail(40)
        for res_name, grp in recent.groupby("Reservoir_name"):
            if len(grp) < 10:
                continue
            vals = pd.to_numeric(grp["Storage"], errors="coerce").dropna()
            mean, std = float(vals.mean()), float(vals.std())
            if std <= 1e-6:
                continue
            last_row = grp.iloc[-1]
            v = float(last_row["Storage"])
            z = (v - mean) / std
            if abs(z) >= z_threshold:
                sev = "CRITICAL" if abs(z) >= 3.2 else "WARNING"
                state = str(last_row.get("State") or "India")
                dt = pd.to_datetime(last_row["Date"], errors="coerce").date()
                direction = "drop" if z < 0 else "spike"
                exp = f"Unusual storage {direction} at {res_name} ({v:.3f} BCM vs mean {mean:.3f} BCM, z={z:.2f})."
                rec = _persist_anomaly("water", state, str(res_name), v, mean, std, z, "BCM", sev, dt, exp)
                found.append(rec.to_dict())

    # 2. Electricity anomalies (state-level generation outliers)
    e_csv = os.path.join(proc_dir, "electricity_processed.csv")
    target_col = "Electricity generation_Total_Total Generation_GWh"
    if os.path.isfile(e_csv):
        df = pd.read_csv(e_csv).dropna(subset=["State", "Year", target_col])
        for st, grp in df.groupby("State"):
            if len(grp) < 5:
                continue
            vals = pd.to_numeric(grp[target_col], errors="coerce").dropna()
            mean, std = float(vals.mean()), float(vals.std())
            if std <= 1e-6:
                continue
            # Check latest year against prior baseline
            latest = grp.sort_values("Year").iloc[-1]
            v = float(latest[target_col])
            z = (v - mean) / std
            if abs(z) >= 1.75:  # small annual sample size
                sev = "CRITICAL" if abs(z) >= 2.2 else "WARNING"
                dt = datetime(int(latest["Year"]), 1, 1).date()
                direction = "drop" if z < 0 else "surge"
                exp = f"Annual generation {direction} in {st} ({v:,.1f} GWh vs mean {mean:,.1f} GWh, z={z:.2f})."
                rec = _persist_anomaly("electricity", str(st), f"{st} ({int(latest['Year'])})", v, mean, std, z, "GWh", sev, dt, exp)
                found.append(rec.to_dict())

    # 3. Food production anomalies (state+crop annual production outliers)
    f_csv = os.path.join(proc_dir, "agriculture", "agriculture_features.csv")
    if os.path.isfile(f_csv):
        df = pd.read_csv(f_csv, usecols=["State_Name", "Crop_Year", "Crop", "Production"])
        agg = df.groupby(["State_Name", "Crop", "Crop_Year"], as_index=False)["Production"].mean()
        for (st, crop), grp in agg.groupby(["State_Name", "Crop"]):
            if len(grp) < 8 or len(found) >= 30:
                continue
            vals = pd.to_numeric(grp["Production"], errors="coerce").dropna()
            mean, std = float(vals.mean()), float(vals.std())
            if std <= 1e-6:
                continue
            latest = grp.sort_values("Crop_Year").iloc[-1]
            v = float(latest["Production"])
            z = (v - mean) / std
            if abs(z) >= z_threshold:
                sev = "CRITICAL" if abs(z) >= 3.2 else "WARNING"
                dt = datetime(int(latest["Crop_Year"]), 1, 1).date()
                direction = "drop" if z < 0 else "spike"
                exp = f"Crop production {direction} for {crop} in {st} ({v:,.1f} Tonnes vs mean {mean:,.1f} Tonnes, z={z:.2f})."
                rec = _persist_anomaly("food", str(st), f"{crop} ({int(latest['Crop_Year'])})", v, mean, std, z, "Tonnes", sev, dt, exp)
                found.append(rec.to_dict())

    return found


def list_anomalies(resource_type=None, severity=None, limit=60):
    if AnomalyRecord.query.count() == 0:
        run_anomaly_scan()
    q = AnomalyRecord.query
    if resource_type in ("water", "electricity", "food"):
        q = q.filter_by(resource_type=resource_type)
    if severity and severity.upper() in ("WARNING", "CRITICAL"):
        q = q.filter_by(severity=severity.upper())
    rows = q.order_by(AnomalyRecord.created_at.desc(), AnomalyRecord.id.desc()).limit(limit).all()
    return [r.to_dict() for r in rows]
