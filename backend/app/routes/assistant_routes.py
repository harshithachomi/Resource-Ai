from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.assistant_service import get_assistant_status, answer_assistant_question

assistant_bp = Blueprint("assistant", __name__, url_prefix="/api/assistant")


@assistant_bp.get("/status")
@jwt_required()
def status():
    return jsonify(get_assistant_status()), 200


@assistant_bp.post("/chat")
@jwt_required()
def chat():
    data = request.get_json(silent=True) or {}
    question = data.get("question") or data.get("message") or ""
    region = data.get("region")
    try:
        return jsonify(answer_assistant_question(question, region_hint=region)), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
