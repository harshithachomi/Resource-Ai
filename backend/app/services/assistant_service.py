"""Floating AI Assistant Service (Phase 8).

Retrieves REAL, authorized context from MySQL (`predictions`, `resource_thresholds`,
`shortage_alerts`, `resource_cost_estimates`, `anomaly_records`, `resource_dependencies`,
`dataset_sources`).

If GEMINI_API_KEY or OPENAI_API_KEY is configured in backend/.env, sends the grounded
JSON context to that LLM via stdlib urllib. Otherwise uses the deterministic
grounded data-explanation engine so every answer stays strictly factual and never
fabricates predictions, costs, or alerts.
"""

import json
import os
import urllib.error
import urllib.request
from app.models import (
    Prediction,
    ShortageAlert,
    ResourceDependency,
    AnomalyRecord,
    ResourceCostEstimate,
    DatasetSource,
)
from app.services.threshold_service import list_all_thresholds, get_threshold_config, classify_value


def get_assistant_status():
    gemini_key = bool(os.getenv("GEMINI_API_KEY", "").strip())
    openai_key = bool(os.getenv("OPENAI_API_KEY", "").strip())
    if gemini_key:
        provider = "gemini"
    elif openai_key:
        provider = "openai"
    else:
        provider = "grounded_data_engine"
    return {
        "ready": True,
        "mode": "llm_connected" if (gemini_key or openai_key) else "grounded_data_engine",
        "provider": provider,
        "api_key_configured": gemini_key or openai_key,
        "note": (
            f"Connected to {provider.upper()} LLM using grounded resourcetwin_db context."
            if (gemini_key or openai_key)
            else "Using ResourceTwin's built-in grounded SQL explanation engine (add GEMINI_API_KEY or OPENAI_API_KEY in backend/.env for generative LLM responses)."
        ),
    }


def _gather_grounded_context(region_hint=None):
    preds_q = Prediction.query.order_by(Prediction.created_at.desc())
    if region_hint:
        preds_q = preds_q.filter(Prediction.region.ilike(f"%{region_hint}%"))
    latest_preds = preds_q.limit(12).all()

    alerts_q = ShortageAlert.query.filter_by(status="active").order_by(ShortageAlert.id.desc())
    if region_hint:
        alerts_q = alerts_q.filter(ShortageAlert.region.ilike(f"%{region_hint}%"))
    alerts = alerts_q.limit(10).all()

    thresholds = list_all_thresholds()
    anomalies = AnomalyRecord.query.order_by(AnomalyRecord.created_at.desc()).limit(8).all()
    costs = ResourceCostEstimate.query.order_by(ResourceCostEstimate.created_at.desc()).limit(10).all()
    deps = ResourceDependency.query.all()
    sources = DatasetSource.query.all()

    return {
        "region_filter": region_hint,
        "latest_predictions": [
            {
                "resource": p.resource_type,
                "region": p.region,
                "predicted_value": float(p.predicted_value),
                "unit": p.unit,
                "date": p.prediction_date.isoformat() if p.prediction_date else None,
                "model": p.model_version,
            }
            for p in latest_preds
        ],
        "active_alerts": [
            {
                "resource": a.resource_type,
                "region": a.region,
                "risk_level": a.risk_level,
                "expected_date": a.expected_date.isoformat() if a.expected_date else None,
                "message": a.alert_message,
            }
            for a in alerts
        ],
        "danger_thresholds": [
            {
                "resource": t["resource_type"],
                "metric": t["metric_key"],
                "region": t["region"],
                "direction": t["direction"],
                "danger": t["danger_threshold"],
                "warning": t["warning_threshold"],
                "unit": t["unit"],
            }
            for t in thresholds
        ],
        "recent_anomalies": [
            {
                "resource": a.resource_type,
                "region": a.region,
                "entity": a.entity_label,
                "value": float(a.detected_value),
                "mean": float(a.baseline_mean),
                "z_score": float(a.z_score),
                "severity": a.severity,
                "unit": a.unit,
            }
            for a in anomalies
        ],
        "recent_cost_estimates": [
            {
                "resource": c.resource_type,
                "region": c.region,
                "cost_inr": float(c.estimated_cost),
                "quantity": float(c.input_quantity),
                "unit": c.unit,
                "danger_status": c.danger_status,
            }
            for c in costs
        ],
        "dependencies": [
            {
                "source": d.source_resource,
                "target": d.target_resource,
                "weight": float(d.impact_factor),
                "description": d.dependency_description,
            }
            for d in deps
        ],
        "dataset_sources": [
            {
                "name": s.source_name,
                "resource": s.resource_type,
                "status": s.status,
                "records": s.record_count,
                "last_updated": s.last_updated_at.isoformat() if s.last_updated_at else None,
            }
            for s in sources
        ],
    }


def _call_gemini(api_key, prompt, context):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    system_prompt = (
        "You are ResourceTwin AI Assistant. Answer concisely and strictly using ONLY the provided JSON data "
        "from resourcetwin_db. Never invent predictions, costs, tariffs, or alerts. Clearly state when data is "
        "unavailable. Explain danger conditions with exact predicted value, threshold, region, date, and severity.\n\n"
        f"CONTEXT JSON:\n{json.dumps(context, default=str)[:12000]}"
    )
    body = json.dumps({
        "contents": [{"parts": [{"text": f"{system_prompt}\n\nUSER QUESTION: {prompt}"}]}]
    }).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data["candidates"][0]["content"]["parts"][0]["text"]


def _call_openai(api_key, prompt, context):
    url = "https://api.openai.com/v1/chat/completions"
    body = json.dumps({
        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        "temperature": 0.2,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are ResourceTwin AI Assistant. Use ONLY the provided JSON data from resourcetwin_db. "
                    "Never fabricate predictions, costs, or alerts. Explain danger conditions using exact values, "
                    "thresholds, region, date, and severity."
                ),
            },
            {
                "role": "user",
                "content": f"DATA CONTEXT:\n{json.dumps(context, default=str)[:12000]}\n\nQUESTION: {prompt}",
            },
        ],
    }).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data["choices"][0]["message"]["content"]


def _grounded_engine_reply(question, context):
    q = question.lower()
    lines = []

    if any(k in q for k in ("danger", "critical", "threshold", "warning", "why")):
        res_focus = None
        for r in ("water", "electricity", "food", "cost"):
            if r in q:
                res_focus = r
                break
        preds = [p for p in context["latest_predictions"] if (not res_focus or p["resource"] == res_focus)]
        if preds:
            p = preds[0]
            metric_key = "storage_bcm" if p["resource"] == "water" else ("generation_gwh" if p["resource"] == "electricity" else "production_tonnes")
            tcfg = get_threshold_config(p["resource"], metric_key, region=p["region"] or "All Regions")
            ev = classify_value(p["predicted_value"], tcfg, resource_label=p["resource"].title(), region=p["region"], date_label=p["date"])
            lines.append(
                f"**{p['resource'].title()} Status ({p['region']}) — {ev['severity']}**\n"
                f"- Latest predicted value: **{p['predicted_value']} {p['unit']}** (date: {p['date'] or 'N/A'})\n"
                f"- Configured danger threshold: **{tcfg['danger_threshold']} {tcfg['unit']}** ({tcfg['direction']} limit)\n"
                f"- Reason: {ev['explanation']}"
            )
        alerts = [a for a in context["active_alerts"] if (not res_focus or a["resource"] == res_focus)]
        if alerts:
            lines.append(f"\n**Active Shortage Alerts ({len(alerts)} shown):**")
            for a in alerts[:4]:
                lines.append(f"- [{a['risk_level'].upper()}] {a['resource'].title()} — {a['region']} (expected {a['expected_date'] or 'N/A'}): {a['message'][:140]}")
        if not lines:
            lines.append("No matching prediction or danger alert records were found in `resourcetwin_db`. Run a prediction first to evaluate thresholds.")

    elif any(k in q for k in ("cost", "tariff", "budget", "expense", "price")):
        costs = context["recent_cost_estimates"]
        if costs:
            total = sum(c["cost_inr"] for c in costs)
            lines.append(f"**Recent Resource Cost Estimates** ({len(costs)} latest records, sum INR {total:,.2f}):")
            for c in costs[:5]:
                lines.append(f"- {c['resource'].title()} ({c['region']}): **INR {c['cost_inr']:,.2f}** for {c['quantity']} {c['unit']} — [{c['danger_status']}]")
            lines.append("\n*Note: Estimates use configurable tariffs in Settings, not live billing transactions.*")
        else:
            lines.append("No resource cost estimates have been saved yet. Use the **Resource Cost Prediction** page to calculate Water, Electricity, or Food production costs.")

    elif any(k in q for k in ("anomal", "spike", "drop", "unusual")):
        anoms = context["recent_anomalies"]
        if anoms:
            lines.append(f"**Detected Statistical Anomalies ({len(anoms)} latest):**")
            for a in anoms[:5]:
                lines.append(f"- [{a['severity']}] {a['resource'].title()} — {a['region']} ({a['entity']}): {a['value']} {a['unit']} (mean {a['mean']}, z={a['z_score']})")
        else:
            lines.append("No anomalies recorded yet. Open **Live Data Monitoring** and click **Run Anomaly Scan**.")

    elif any(k in q for k in ("depend", "cascade", "nexus")):
        deps = context["dependencies"]
        if deps:
            lines.append("**Configured Resource Dependencies:**")
            for d in deps:
                lines.append(f"- {d['source'].title()} → {d['target'].title()} (impact factor **{d['weight']}**): {d['description']}")
        else:
            lines.append("No resource dependency edges are currently configured in `resourcetwin_db`.")

    elif any(k in q for k in ("dataset", "live", "update", "fresh", "source")):
        srcs = context["dataset_sources"]
        if srcs:
            lines.append(f"**Dataset Sources ({len(srcs)} tracked):**")
            for s in srcs[:6]:
                lines.append(f"- {s['name']} ({s['resource']}): status **{s['status']}**, {s['records'] or 0:,} rows (updated: {(s['last_updated'] or 'N/A')[:10]})")
            lines.append("\n*Static local CSVs are truthfully labeled 'historical' or 'recently_updated' — never 'live'.*")
        else:
            lines.append("No dataset sources tracked yet. Visit **Live Data Monitoring**.")

    else:
        # Overview summary grounded directly in DB records
        p_count = len(context["latest_predictions"])
        a_count = len(context["active_alerts"])
        an_count = len(context["recent_anomalies"])
        lines.append("**ResourceTwin Live System Snapshot (from `resourcetwin_db`):**")
        lines.append(f"- Latest predictions loaded: **{p_count}** | Active shortage alerts: **{a_count}** | Recent anomalies: **{an_count}**")
        if context["latest_predictions"]:
            p0 = context["latest_predictions"][0]
            lines.append(f"- Most recent prediction: **{p0['resource'].title()}** in **{p0['region']}** = **{p0['predicted_value']} {p0['unit']}** ({p0['date'] or 'N/A'}).")
        if context["active_alerts"]:
            a0 = context["active_alerts"][0]
            lines.append(f"- Latest active alert: **[{a0['risk_level'].upper()}]** {a0['resource'].title()} in {a0['region']}.")
        lines.append("\nTry asking: *\"Why is Water critical?\"*, *\"Show latest cost estimates\"*, *\"List detected anomalies\"*, or *\"Check dataset update status\"*.")

    return "\n".join(lines)


def answer_assistant_question(question, region_hint=None):
    prompt = (question or "").strip()
    if not prompt:
        raise ValueError("Please enter a question for the assistant.")

    context = _gather_grounded_context(region_hint=region_hint)
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()

    provider_used = "grounded_data_engine"
    reply = None
    if gemini_key:
        try:
            reply = _call_gemini(gemini_key, prompt, context)
            provider_used = "gemini"
        except Exception:
            reply = None
    elif openai_key:
        try:
            reply = _call_openai(openai_key, prompt, context)
            provider_used = "openai"
        except Exception:
            reply = None

    if not reply:
        reply = _grounded_engine_reply(prompt, context)

    return {
        "reply": reply,
        "provider": provider_used,
        "grounded_counts": {
            "predictions": len(context["latest_predictions"]),
            "active_alerts": len(context["active_alerts"]),
            "anomalies": len(context["recent_anomalies"]),
            "cost_estimates": len(context["recent_cost_estimates"]),
        },
    }
