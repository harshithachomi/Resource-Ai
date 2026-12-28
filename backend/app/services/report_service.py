"""Report Generation Service (PDF via ReportLab and CSV) — Part 4.

Aligns strictly with `resourcetwin_db.reports` columns:
id, report_name, report_type, file_path, generated_by, created_at.
"""

import csv
import os
from datetime import datetime, timezone
from flask import current_app
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet
from app.models import (
    db,
    Report,
    Prediction,
    ShortageAlert,
    AllocationPlan,
    ModelMetric,
    SimulationResult,
)


def _collect_report_sections(report_type, region):
    sections = []
    pred_q = Prediction.query
    alert_q = ShortageAlert.query
    alloc_q = AllocationPlan.query
    sim_q = SimulationResult.query

    if region and region != "All Regions":
        pred_q = pred_q.filter_by(region=region)
        alert_q = alert_q.filter_by(region=region)
        alloc_q = alloc_q.filter_by(region=region)
        sim_q = sim_q.filter_by(region=region)

    if report_type in ("resource", "water", "electricity", "prediction"):
        pq = pred_q
        if report_type in ("water", "electricity"):
            pq = pq.filter_by(resource_type=report_type)
        preds = pq.order_by(Prediction.created_at.desc()).limit(25).all()
        sections.append(
            {
                "heading": "Prediction Results",
                "headers": ["Resource", "Region", "Date", "Predicted", "Actual", "Unit", "Model"],
                "rows": [
                    [
                        r.resource_type.title(),
                        r.region or "N/A",
                        r.prediction_date.isoformat() if r.prediction_date else "-",
                        str(r.predicted_value),
                        str(r.actual_value) if r.actual_value is not None else "N/A",
                        r.unit or "",
                        r.model_version or "Trained ML",
                    ]
                    for r in preds
                ],
            }
        )

    if report_type in ("resource", "water", "electricity", "shortage"):
        aq = alert_q
        if report_type in ("water", "electricity"):
            aq = aq.filter_by(resource_type=report_type)
        alerts = aq.order_by(ShortageAlert.created_at.desc()).limit(25).all()
        sections.append(
            {
                "heading": "Shortage Alerts",
                "headers": ["Resource", "Region", "Risk", "Expected Date", "Status", "Message"],
                "rows": [
                    [
                        r.resource_type.title(),
                        r.region,
                        r.risk_level.upper(),
                        r.expected_date.isoformat() if r.expected_date else "N/A",
                        r.status.title(),
                        (r.alert_message or "")[:80],
                    ]
                    for r in alerts
                ],
            }
        )

    if report_type in ("resource", "model_performance"):
        metrics = ModelMetric.query.order_by(ModelMetric.resource_type.asc()).all()
        sections.append(
            {
                "heading": "Model Evaluation Metrics",
                "headers": ["Resource", "Algorithm", "MAE", "RMSE", "R2 Score"],
                "rows": [
                    [
                        m.resource_type.title(),
                        m.model_name,
                        str(m.mae) if m.mae is not None else "N/A",
                        str(m.rmse) if m.rmse is not None else "N/A",
                        str(m.r2_score) if m.r2_score is not None else "N/A",
                    ]
                    for m in metrics
                ],
            }
        )

    if report_type in ("resource", "allocation"):
        allocs = alloc_q.order_by(AllocationPlan.created_at.desc()).limit(20).all()
        sections.append(
            {
                "heading": "Allocation Plans",
                "headers": ["Region", "Resource", "Current", "Recommended", "Unit", "Status"],
                "rows": [
                    [
                        a.region,
                        a.resource_type.title(),
                        str(a.current_allocation or 0),
                        str(a.recommended_allocation or 0),
                        a.unit or "",
                        (a.status or "pending").title(),
                    ]
                    for a in allocs
                ],
            }
        )

    if report_type == "simulation":
        sims = sim_q.order_by(SimulationResult.created_at.desc()).limit(20).all()
        sections.append(
            {
                "heading": "Scenario Simulations (Hypothetical)",
                "headers": ["Scenario Name", "Region", "Water Δ%", "Elec Δ%", "Food Δ%", "Date"],
                "rows": [
                    [
                        s.scenario_name or "Scenario",
                        s.region or "N/A",
                        str((s.input_parameters or {}).get("water_delta_percent", 0)),
                        str((s.input_parameters or {}).get("electricity_delta_percent", 0)),
                        str((s.input_parameters or {}).get("food_delta_percent", 0)),
                        s.created_at.strftime("%Y-%m-%d") if s.created_at else "-",
                    ]
                    for s in sims
                ],
            }
        )

    return sections


def serialize_report(report, users_by_id=None):
    fpath = report.file_path or ""
    ext = os.path.splitext(fpath)[1].lstrip(".").lower() or "pdf"
    exists = bool(fpath and os.path.isfile(fpath))
    return {
        "id": report.id,
        "report_name": report.report_name,
        "title": report.report_name,
        "report_type": report.report_type or "resource",
        "format": ext,
        "file_path": fpath,
        "file_exists": exists,
        "generated_by": report.generated_by,
        "generated_by_email": (users_by_id or {}).get(report.generated_by, "System"),
        "created_at": report.created_at.isoformat() if report.created_at else None,
    }


def generate_report(report_type, region="All Regions", fmt="pdf", title=None, user_id=None):
    rtype = (report_type or "resource").lower()
    allowed = ("resource", "water", "electricity", "prediction", "shortage", "model_performance", "allocation", "simulation")
    if rtype not in allowed:
        raise ValueError(f"Invalid report_type. Allowed: {allowed}")
    out_fmt = (fmt or "pdf").lower()
    if out_fmt not in ("pdf", "csv"):
        raise ValueError("Format must be 'pdf' or 'csv'.")

    os.makedirs(current_app.config["REPORT_FOLDER"], exist_ok=True)
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    ts = now_utc.strftime("%Y%m%d_%H%M%S")
    clean_title = title or f"{rtype.replace('_', ' ').title()} Report ({region})"
    filename = f"resourcetwin_{rtype}_{ts}.{out_fmt}"
    file_path = os.path.join(current_app.config["REPORT_FOLDER"], filename)

    sections = _collect_report_sections(rtype, region)

    if out_fmt == "csv":
        with open(file_path, "w", newline="", encoding="utf-8") as fh:
            writer = csv.writer(fh)
            writer.writerow([clean_title])
            writer.writerow([f"Generated: {now_utc.isoformat()} UTC", f"Region: {region}"])
            writer.writerow(["Generated from verified database records and trained ML models (Water, Electricity, Food)."])
            for sec in sections:
                writer.writerow([])
                writer.writerow([sec["heading"]])
                writer.writerow(sec["headers"])
                if sec["rows"]:
                    writer.writerows(sec["rows"])
                else:
                    writer.writerow(["No records available for this section."])
    else:
        doc = SimpleDocTemplate(file_path, pagesize=A4)
        styles = getSampleStyleSheet()
        story = [
            Paragraph(f"<b>ResourceTwin</b> — {clean_title}", styles["Title"]),
            Spacer(1, 6),
            Paragraph(
                f"Region: {region} | Type: {rtype.replace('_', ' ').title()} | "
                f"Generated: {now_utc.strftime('%Y-%m-%d %H:%M UTC')}",
                styles["Normal"],
            ),
            Paragraph(
                "Generated from verified database records and trained ML models (Water, Electricity, Food).",
                styles["Italic"],
            ),
            Spacer(1, 14),
        ]
        for sec in sections:
            story.append(Paragraph(f"<b>{sec['heading']}</b>", styles["Heading3"]))
            data = [sec["headers"]] + (sec["rows"] if sec["rows"] else [["No records available"] + [""] * (len(sec["headers"]) - 1)])
            tbl = Table(data, repeatRows=1)
            tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2563EB")),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F6FF")]),
                    ]
                )
            )
            story.append(tbl)
            story.append(Spacer(1, 12))
        doc.build(story)

    record = Report(
        report_name=clean_title,
        report_type=rtype,
        file_path=file_path,
        generated_by=user_id,
    )
    db.session.add(record)
    db.session.commit()
    return serialize_report(record)
