"""Dataset Upload & CSV Validation Service."""

import os
from datetime import datetime
import pandas as pd
from werkzeug.utils import secure_filename
from flask import current_app
from app.models import db, Dataset

MAX_FILE_BYTES = 15 * 1024 * 1024  # 15 MB

# Minimum domain recommendations (flexible validation without assuming identical schemas)
DOMAIN_HINT_COLUMNS = {
    "water": {"region", "storage_percent"},
    "electricity": {"location", "demand_mw"},
    "food": {"crop_name", "production_tons"},
}


def process_csv_upload(file_storage, resource_type="general", user_id=None):
    if not file_storage or not file_storage.filename:
        raise ValueError("No file provided.")

    filename = secure_filename(file_storage.filename)
    if not filename.lower().endswith(".csv"):
        raise ValueError("Invalid file type. Only .csv files are supported.")

    os.makedirs(current_app.config["UPLOAD_FOLDER"], exist_ok=True)
    timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    stored_name = f"{timestamp}_{filename}"
    stored_path = os.path.join(current_app.config["UPLOAD_FOLDER"], stored_name)
    file_storage.save(stored_path)

    file_size = os.path.getsize(stored_path)
    if file_size == 0:
        os.remove(stored_path)
        raise ValueError("Uploaded CSV file is empty.")
    if file_size > MAX_FILE_BYTES:
        os.remove(stored_path)
        raise ValueError("File exceeds maximum allowed size of 15 MB.")

    validation_errors = []
    validation_status = "valid"

    try:
        df = pd.read_csv(stored_path)
    except Exception as exc:
        os.remove(stored_path)
        raise ValueError(f"Failed to parse CSV file: {exc}")

    if df.empty or len(df.columns) == 0:
        validation_errors.append("CSV contains no data rows or columns.")
        validation_status = "error"

    missing_count = int(df.isna().sum().sum())
    duplicate_count = int(df.duplicated().sum())
    columns = [str(c) for c in df.columns.tolist()]

    if missing_count > 0:
        missing_by_col = {
            str(col): int(cnt) for col, cnt in df.isna().sum().items() if int(cnt) > 0
        }
        validation_errors.append(f"Detected {missing_count} missing cell(s): {missing_by_col}")
        if validation_status == "valid":
            validation_status = "warning"

    if duplicate_count > 0:
        validation_errors.append(f"Detected {duplicate_count} duplicate row(s).")
        if validation_status == "valid":
            validation_status = "warning"

    res_type = (resource_type or "general").lower()
    if res_type not in ("water", "electricity", "food", "general"):
        res_type = "general"

    if res_type in DOMAIN_HINT_COLUMNS:
        lower_cols = {c.strip().lower() for c in columns}
        missing_hints = DOMAIN_HINT_COLUMNS[res_type] - lower_cols
        if missing_hints:
            validation_errors.append(
                f"Optional domain columns not present for '{res_type}' schema: {sorted(missing_hints)}. "
                f"Verify column mapping when connecting the trained ML model."
            )
            if validation_status == "valid":
                validation_status = "warning"

    dataset = Dataset(
        filename=filename,
        stored_path=stored_path,
        resource_type=res_type,
        file_size_bytes=file_size,
        row_count=int(len(df)),
        column_count=int(len(columns)),
        columns_json=columns,
        missing_values_count=missing_count,
        duplicate_rows_count=duplicate_count,
        validation_status=validation_status,
        validation_errors_json=validation_errors,
        uploaded_by=user_id,
    )
    db.session.add(dataset)
    db.session.commit()

    preview = df.head(10).fillna("").to_dict(orient="records")
    data = dataset.to_dict()
    data["preview"] = preview
    return data


def get_dataset_detail(dataset_id):
    dataset = Dataset.query.get(dataset_id)
    if not dataset:
        return None
    preview = []
    if dataset.stored_path and os.path.isfile(dataset.stored_path):
        try:
            df = pd.read_csv(dataset.stored_path, nrows=20)
            preview = df.fillna("").to_dict(orient="records")
        except Exception:
            preview = []
    result = dataset.to_dict()
    result["preview"] = preview
    return result
