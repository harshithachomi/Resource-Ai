import os
import pandas as pd
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required
from werkzeug.utils import secure_filename
from app.models import db, Dataset
from app.services.water_service import EXPECTED_WATER_FEATURES
from app.services.electricity_service import EXPECTED_ELECTRICITY_FEATURES
from app.utils import role_required, get_current_user_id, log_activity

datasets_bp = Blueprint("datasets", __name__, url_prefix="/api/datasets")


def _inspect_csv_file(file_path, resource_type):
    if not file_path or not os.path.isfile(file_path):
        return None
    df = pd.read_csv(file_path)
    cols = [str(c) for c in df.columns.tolist()]
    dtypes = {str(c): str(df[c].dtype) for c in df.columns}
    missing_values = int(df.isna().sum().sum())
    duplicate_rows = int(df.duplicated().sum())

    model_compatibility = {"checked": False, "compatible": None, "missing_features": []}
    if resource_type == "water":
        missing_f = [f for f in EXPECTED_WATER_FEATURES if f not in cols]
        model_compatibility = {"checked": True, "compatible": len(missing_f) == 0, "missing_features": missing_f}
    elif resource_type == "electricity":
        missing_f = [f for f in EXPECTED_ELECTRICITY_FEATURES if f not in cols]
        model_compatibility = {"checked": True, "compatible": len(missing_f) == 0, "missing_features": missing_f}

    return {
        "row_count": int(len(df)),
        "column_count": int(len(cols)),
        "columns": cols,
        "dtypes": dtypes,
        "missing_values_count": missing_values,
        "duplicate_rows_count": duplicate_rows,
        "file_size_bytes": os.path.getsize(file_path),
        "model_compatibility": model_compatibility,
        "preview_rows": df.head(10).fillna("").to_dict(orient="records"),
    }


@datasets_bp.get("")
@jwt_required()
def list_datasets():
    rows = Dataset.query.order_by(Dataset.created_at.desc()).all()
    items = []
    for r in rows:
        d = r.to_dict()
        d["file_exists"] = bool(r.file_path and os.path.isfile(r.file_path))
        d["file_size_bytes"] = os.path.getsize(r.file_path) if d["file_exists"] else None
        items.append(d)
    return jsonify({"datasets": items}), 200


@datasets_bp.get("/<int:dataset_id>")
@jwt_required()
def get_dataset_detail(dataset_id):
    ds = Dataset.query.get(dataset_id)
    if not ds:
        return jsonify({"error": "Dataset not found."}), 404
    d = ds.to_dict()
    try:
        info = _inspect_csv_file(ds.file_path, ds.resource_type)
        if info:
            d.update(info)
        else:
            d["file_exists"] = False
            d["preview_rows"] = []
    except Exception as exc:
        d["inspection_error"] = str(exc)
        d["preview_rows"] = []
    return jsonify({"dataset": d}), 200


@datasets_bp.post("/upload")
@role_required("admin", "analyst")
def upload_dataset():
    if "file" not in request.files:
        return jsonify({"error": "No file field found in multipart request."}), 400
    file_storage = request.files["file"]
    if not file_storage or not file_storage.filename:
        return jsonify({"error": "No file selected."}), 400

    filename = secure_filename(file_storage.filename)
    if not filename.lower().endswith(".csv"):
        return jsonify({"error": "Only CSV files are supported."}), 400

    resource_type = (request.form.get("resource_type") or "water").strip().lower()
    if resource_type not in ("water", "electricity", "food"):
        resource_type = "water"

    upload_dir = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_dir, exist_ok=True)
    save_path = os.path.join(upload_dir, filename)
    file_storage.save(save_path)

    try:
        info = _inspect_csv_file(save_path, resource_type)
        row_count = info["row_count"]
        status = "validated" if row_count > 0 else "failed"
    except Exception as exc:
        if os.path.isfile(save_path):
            os.remove(save_path)
        return jsonify({"error": f"Invalid CSV file: {exc}"}), 400

    ds = Dataset(
        dataset_name=filename,
        resource_type=resource_type,
        file_path=save_path,
        file_type="csv",
        uploaded_by=get_current_user_id(),
        record_count=row_count,
        upload_status=status,
    )
    db.session.add(ds)
    db.session.commit()
    log_activity("DATASET_UPLOADED", "dataset", ds.id, f"Uploaded {filename} ({row_count} rows)")
    out = ds.to_dict()
    out.update(info)
    return jsonify({"dataset": out}), 201


@datasets_bp.delete("/<int:dataset_id>")
@role_required("admin", "analyst")
def delete_dataset(dataset_id):
    dataset = Dataset.query.get(dataset_id)
    if not dataset:
        return jsonify({"error": "Dataset not found."}), 404

    upload_dir = os.path.abspath(current_app.config["UPLOAD_FOLDER"])
    stored = os.path.abspath(dataset.file_path or "")
    # Never delete original training datasets in Mini project/
    if stored.startswith(upload_dir) and os.path.isfile(stored):
        os.remove(stored)

    name = dataset.dataset_name
    db.session.delete(dataset)
    db.session.commit()
    log_activity("DATASET_DELETED", "dataset", dataset_id, f"Removed dataset {name}")
    return jsonify({"message": f"Dataset '{name}' removed."}), 200
