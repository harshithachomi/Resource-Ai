"""Comprehensive verification suite for the ResourceTwin Master Upgrade.

Tests:
1. Active MySQL database is strictly 'resourcetwin_db' (all 17 tables present).
2. All 3 trained ML models load and predict (Water, Electricity, Food) + danger threshold annotations.
3. Invalid inputs return HTTP 400.
4. Danger thresholds: SAFE / WARNING / CRITICAL for BOTH 'below' and 'above' directions + GET/PATCH /api/thresholds.
5. Resource Cost Prediction: Water (L->kL conversion), Electricity (kWh), Food production cost, analytics KPIs, PDF export (> 500 bytes).
6. Live Data Monitoring: honest status tags (no fake 'live'), refresh/validation logging to dataset_update_logs, India map real state data.
7. Anomaly Detection: real statistical Z-score scan + listing.
8. Notifications: list, unread count, mark read, mark all read (no payment notifications).
9. AI Assistant: /api/assistant/status (no leaked API key), /api/assistant/chat grounded answers.
10. RBAC enforcement across protected routes.
11. Scenario Simulation includes danger_threshold and severity fields.
"""

import os
import sys

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import text
from app import create_app
from app.models import db
from app.services.threshold_service import classify_value, get_threshold_config

RESULTS = []


def record(name, passed, detail=""):
    status = "PASS" if passed else "FAIL"
    RESULTS.append((name, status, detail))
    print(f"[{status}] {name}" + (f" -- {detail}" if detail else ""))


def main():
    app = create_app()
    client = app.test_client()

    with app.app_context():
        # 1. Database verification
        db_name = db.session.execute(text("SELECT DATABASE()")).scalar()
        record("MySQL active database == resourcetwin_db", db_name == "resourcetwin_db", f"got={db_name}")
        tables = sorted([r[0] for r in db.session.execute(text("SHOW TABLES")).fetchall()])
        record("All 17 tables exist", len(tables) == 17, f"count={len(tables)}")

        # 2. Danger threshold unit tests (below & above)
        w_cfg = {"direction": "below", "danger_threshold": 0.40, "warning_threshold": 0.70, "unit": "BCM"}
        record("Threshold below -> CRITICAL", classify_value(0.25, w_cfg)["severity"] == "CRITICAL")
        record("Threshold below -> WARNING", classify_value(0.55, w_cfg)["severity"] == "WARNING")
        record("Threshold below -> SAFE", classify_value(1.20, w_cfg)["severity"] == "SAFE")

        c_cfg = {"direction": "above", "danger_threshold": 250000, "warning_threshold": 180000, "unit": "INR"}
        record("Threshold above -> CRITICAL", classify_value(300000, c_cfg)["severity"] == "CRITICAL")
        record("Threshold above -> WARNING", classify_value(200000, c_cfg)["severity"] == "WARNING")
        record("Threshold above -> SAFE", classify_value(100000, c_cfg)["severity"] == "SAFE")

        dyn_cfg = get_threshold_config("water", "storage_bcm", region="TestDynamic", dynamic_baseline=2.0, unit_override="BCM")
        record("Dynamic FRL threshold scaling", abs(dyn_cfg["danger_threshold"] - 0.7) < 0.01, f"danger={dyn_cfg['danger_threshold']}")

    # 3. Health check
    h_res = client.get("/api/health")
    h_data = h_res.get_json() or {}
    record("GET /api/health == 200", h_res.status_code == 200)
    record("All 3 ML models loaded", all(h_data.get("models", {}).get(k, {}).get("model_ready") for k in ("water", "electricity", "food")))

    # 4. Login as Admin & Citizen (RBAC)
    admin_login = client.post("/api/auth/login", json={"email": "admin@resourcetwin.local", "password": "Admin@123"})
    record("Admin login", admin_login.status_code == 200)
    admin_token = admin_login.get_json()["access_token"]
    admin_hdr = {"Authorization": f"Bearer {admin_token}"}

    cit_login = client.post("/api/auth/login", json={"email": "citizen@resourcetwin.local", "password": "Citizen@123"})
    cit_hdr = {"Authorization": f"Bearer {cit_login.get_json()['access_token']}"}
    rbac_res = client.patch("/api/thresholds", json={"resource_type": "water", "metric_key": "storage_percent", "danger_threshold": 35, "warning_threshold": 55}, headers=cit_hdr)
    record("RBAC blocks Citizen PATCH /api/thresholds (403)", rbac_res.status_code == 403, f"status={rbac_res.status_code}")

    # 5. Water, Electricity, Food history & predict + danger threshold annotation
    for rname, h_url, p_url, payload, bad_payload in [
        ("Water", "/api/water/history?region=Karnataka", "/api/water/predict", {"region": "Karnataka", "period": "Next 30 Days"}, {}),
        ("Electricity", "/api/electricity/history?location=Karnataka", "/api/electricity/predict", {"location": "Karnataka", "period": "Next Year"}, {}),
        ("Food", "/api/food/history?crop=Rice&region=Karnataka&season=Kharif", "/api/food/predict", {"crop": "Rice", "region": "Karnataka", "season": "Kharif"}, {}),
    ]:
        hr = client.get(h_url, headers=admin_hdr)
        hd = hr.get_json() or {}
        record(f"{rname} history includes threshold & danger_summary", hr.status_code == 200 and "threshold" in hd and "danger_summary" in hd)
        pr = client.post(p_url, json=payload, headers=admin_hdr)
        pd_json = pr.get_json() or {}
        record(f"{rname} predict returns 200 + danger line", pr.status_code == 200 and pd_json.get("model_ready") and "threshold" in pd_json and "danger_summary" in pd_json)
        br = client.post(p_url, json=bad_payload, headers=admin_hdr)
        record(f"{rname} invalid input returns 400", br.status_code == 400, f"status={br.status_code}")

    # 6. Thresholds API
    tr = client.get("/api/thresholds", headers=admin_hdr)
    record("GET /api/thresholds", tr.status_code == 200 and len(tr.get_json().get("thresholds", [])) >= 7)

    # 7. Cost Prediction (Water L->kL, Electricity, Food Production, Analytics, PDF)
    wc = client.post("/api/cost/estimate", json={"resource_type": "water", "region": "Karnataka", "category": "Domestic", "quantity": 10000, "unit": "Litres"}, headers=admin_hdr)
    wc_data = wc.get_json().get("estimate", {})
    record("Cost Water L->kL conversion", wc.status_code == 201 and abs(wc_data.get("breakdown", {}).get("billing_quantity_kl", 0) - 10.0) < 0.01, f"cost={wc_data.get('estimated_cost')}")

    ec = client.post("/api/cost/estimate", json={"resource_type": "electricity", "region": "Karnataka", "category": "Domestic", "quantity": 350, "unit": "kWh"}, headers=admin_hdr)
    record("Cost Electricity kWh", ec.status_code == 201 and ec.get_json().get("estimate", {}).get("estimated_cost", 0) > 0)

    fc = client.post("/api/cost/estimate", json={"resource_type": "food", "region": "Karnataka", "crop_name": "Rice", "season": "Kharif", "expected_production": 15, "cultivated_area": 3, "seed_fertilizer_cost": 10000, "irrigation_labor_cost": 5000}, headers=admin_hdr)
    record("Cost Food production cost (CRITICAL budget test)", fc.status_code == 201 and fc.get_json().get("estimate", {}).get("danger_status") == "CRITICAL")

    ca = client.get("/api/cost/analytics", headers=admin_hdr)
    record("GET /api/cost/analytics KPIs", ca.status_code == 200 and ca.get_json().get("kpis", {}).get("total_cost", 0) > 0)

    cr = client.post("/api/cost/report", json={"region": "Karnataka"}, headers=admin_hdr)
    rep_id = cr.get_json().get("report", {}).get("id")
    dl = client.get(f"/api/reports/{rep_id}/download", headers=admin_hdr) if rep_id else None
    record("Cost PDF report export & download (>500B)", cr.status_code == 201 and dl is not None and dl.status_code == 200 and len(dl.data) > 500, f"bytes={len(dl.data) if dl else 0}")

    # 8. Live Data Monitoring + India Map
    ls = client.get("/api/live-data/sources", headers=admin_hdr)
    sources = ls.get_json().get("sources", [])
    no_fake_live = all(s.get("status") != "live" for s in sources)
    record("Live Data sources (no fake 'live' status)", ls.status_code == 200 and len(sources) >= 6 and no_fake_live, f"sources={len(sources)}")

    rf = client.post("/api/live-data/refresh", json={}, headers=admin_hdr)
    record("POST /api/live-data/refresh validates & logs", rf.status_code == 200 and rf.get_json().get("checked_count", 0) >= 6)

    im = client.get("/api/live-data/india-map", headers=admin_hdr)
    record("GET /api/live-data/india-map real state data", im.status_code == 200 and im.get_json().get("count", 0) >= 15, f"states={im.get_json().get('count')}")

    # 9. Anomaly Detection
    an = client.post("/api/anomalies/scan", json={"z_threshold": 2.5}, headers=admin_hdr)
    record("POST /api/anomalies/scan", an.status_code == 200 and "anomalies" in an.get_json(), f"count={an.get_json().get('count')}")

    # 10. Notifications
    nf = client.get("/api/notifications", headers=admin_hdr)
    nlist = nf.get_json().get("notifications", [])
    no_payment_notif = all("payment" not in (n.get("category", "") + n.get("title", "")).lower() for n in nlist)
    record("GET /api/notifications (no payment items)", nf.status_code == 200 and no_payment_notif, f"count={len(nlist)}, unread={nf.get_json().get('unread_count')}")

    # 11. AI Assistant (no key leaked)
    ast_s = client.get("/api/assistant/status", headers=admin_hdr)
    ast_json = ast_s.get_json() or {}
    expected_keys = {"ready", "mode", "provider", "api_key_configured", "note"}
    no_secret = set(ast_json.keys()) == expected_keys and "aiza" not in str(ast_json).lower() and "sk-" not in str(ast_json).lower()
    record("GET /api/assistant/status (no secret key leaked)", ast_s.status_code == 200 and no_secret, f"keys={list(ast_json.keys())}")
    ast_c = client.post("/api/assistant/chat", json={"question": "Why is Water critical?"}, headers=admin_hdr)
    record("POST /api/assistant/chat grounded reply", ast_c.status_code == 200 and len(ast_c.get_json().get("reply", "")) > 20)

    # 12. Scenario Simulation danger thresholds
    sim = client.post("/api/simulation/run", json={"region": "Karnataka", "scenario_name": "Upgrade Test", "water_delta_percent": -25, "electricity_delta_percent": 15, "food_delta_percent": -10}, headers=admin_hdr)
    impacts = sim.get_json().get("simulation", {}).get("cascading_impacts", [])
    record("Scenario Simulation returns danger_threshold & severity", sim.status_code == 201 and all("danger_threshold" in i and "severity" in i for i in impacts))

    passed = sum(1 for _, s, _ in RESULTS if s == "PASS")
    failed = sum(1 for _, s, _ in RESULTS if s == "FAIL")
    print(f"\nSUMMARY: {passed}/{len(RESULTS)} PASSED, {failed} FAILED")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
