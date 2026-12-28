import os
import sys
import joblib
import numpy as np
from sklearn.linear_model import LinearRegression

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from app.services.dependency_service import build_dependency_graph, compute_cascade_impact
from app.services.shortage_service import (
    evaluate_water_shortage,
    evaluate_electricity_shortage,
    evaluate_food_shortage,
)
from app.services.water_service import _load_model_bundle


def test_health_reports_awaiting_models_when_missing():
    app = create_app()
    client = app.test_client()
    resp = client.get("/api/health")
    data = resp.get_json()
    assert "models" in data
    assert data["models"]["water"]["status"] == "awaiting_trained_model"
    assert data["models"]["electricity"]["status"] == "awaiting_trained_model"
    assert data["models"]["food"]["status"] == "awaiting_trained_model"


def test_shortage_thresholds():
    assert evaluate_water_shortage("Karnataka", 35.0, "Next 30 Days")["risk_level"] == "High"
    assert evaluate_water_shortage("Karnataka", 50.0, "Next 30 Days")["risk_level"] == "Medium"
    assert evaluate_water_shortage("Karnataka", 72.0, "Next 30 Days")["risk_level"] == "Low"

    assert evaluate_electricity_shortage("Bengaluru", 2850, 3000, "7d")["risk_level"] == "High"
    assert evaluate_electricity_shortage("Bengaluru", 2500, 3000, "7d")["risk_level"] == "Medium"
    assert evaluate_electricity_shortage("Bengaluru", 1800, 3000, "7d")["risk_level"] == "Low"

    assert evaluate_food_shortage("Karnataka", "Rice", 1600, 2000, "Kharif")["risk_level"] == "High"
    assert evaluate_food_shortage("Karnataka", "Rice", 1850, 2000, "Kharif")["risk_level"] == "Medium"
    assert evaluate_food_shortage("Karnataka", "Rice", 2100, 2000, "Kharif")["risk_level"] == "Low"


def test_dependency_graph_and_cascade():
    app = create_app()
    with app.app_context():
        graph = build_dependency_graph()
        assert len(graph["nodes"]) == 3
        assert len(graph["edges"]) == 6
        impact = compute_cascade_impact("water", -20)
        by_res = {item["resource"]: item for item in impact["impacts"]}
        assert by_res["water"]["severity"] == "High"
        assert by_res["food"]["cascading_impact_percent"] < 0
        assert by_res["electricity"]["cascading_impact_percent"] < 0


def test_sklearn_bundle_loader(tmp_path):
    X = np.array([[50.0], [60.0], [70.0]])
    y = np.array([52.0, 61.0, 71.0])
    reg = LinearRegression().fit(X, y)
    bundle_path = tmp_path / "water_model.pkl"
    joblib.dump(
        {
            "model": reg,
            "preprocessor": None,
            "feature_columns": ["current_storage_percent"],
            "metrics": {"mae": 0.5, "rmse": 0.6, "r2": 0.99},
        },
        bundle_path,
    )
    loaded = _load_model_bundle(str(bundle_path))
    pred = loaded["model"].predict([[65.0]])
    assert 64.0 < float(pred[0]) < 68.0
