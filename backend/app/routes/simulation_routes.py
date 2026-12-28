from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models import db, SimulationResult
from app.services.simulation_service import run_scenario_simulation, list_simulations
from app.utils import role_required, get_current_user_id, log_activity

simulation_bp = Blueprint("simulation", __name__, url_prefix="/api/simulation")


@simulation_bp.post("/run")
@role_required("admin", "analyst", "authority")
def run_sim():
    data = request.get_json(silent=True) or {}
    region = (data.get("region") or "Karnataka").strip()
    scenario_name = (data.get("scenario_name") or "").strip()
    water_delta = data.get("water_delta_percent", 0)
    elec_delta = data.get("electricity_delta_percent", 0)
    food_delta = data.get("food_delta_percent", 0)

    try:
        result = run_scenario_simulation(
            region=region,
            scenario_name=scenario_name,
            water_delta_percent=water_delta,
            electricity_delta_percent=elec_delta,
            food_delta_percent=food_delta,
            user_id=get_current_user_id(),
        )
        log_activity(
            "SIMULATION_RUN",
            "simulation_result",
            result["id"],
            f"Scenario={result['scenario_name']} ({region})",
        )
        return jsonify({"simulation": result}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@simulation_bp.get("/history")
@jwt_required()
def history():
    return jsonify({"simulations": list_simulations(limit=30)}), 200


@simulation_bp.delete("/<int:sim_id>")
@role_required("admin", "authority")
def delete_sim(sim_id):
    sim = SimulationResult.query.get(sim_id)
    if not sim:
        return jsonify({"error": "Simulation record not found."}), 404
    name = sim.scenario_name
    db.session.delete(sim)
    db.session.commit()
    log_activity("SIMULATION_DELETED", "simulation_result", sim_id, f"Deleted {name}")
    return jsonify({"message": f"Deleted simulation '{name}'."}), 200
