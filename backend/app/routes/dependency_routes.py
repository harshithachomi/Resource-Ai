from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services import build_dependency_graph, compute_cascade_impact

dependency_bp = Blueprint("dependencies", __name__, url_prefix="/api/dependencies")


@dependency_bp.get("")
@jwt_required()
def get_dependencies():
    return jsonify(build_dependency_graph()), 200


@dependency_bp.get("/impact")
@jwt_required()
def get_impact():
    source = request.args.get("source", "water")
    shock = request.args.get("shock", "-20")
    try:
        result = compute_cascade_impact(source, float(shock))
        return jsonify(result), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
