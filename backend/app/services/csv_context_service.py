"""Helper to inspect original training CSV datasets kept on disk in backend/datasets/
without requiring bulk insertion into MySQL.
"""

import os
import pandas as pd
from flask import current_app


def list_training_csvs(domain=None):
    ds_dir = current_app.config.get("DATASETS_FOLDER")
    if not ds_dir or not os.path.isdir(ds_dir):
        return []
    matches = []
    for fname in sorted(os.listdir(ds_dir)):
        if not fname.lower().endswith(".csv"):
            continue
        if domain and domain.lower() not in fname.lower():
            continue
        matches.append(os.path.join(ds_dir, fname))
    return matches


def read_training_csv_tail(domain, max_rows=30):
    """Read tail rows of a domain training CSV if present in backend/datasets/."""
    files = list_training_csvs(domain=domain)
    if not files:
        return None
    try:
        df = pd.read_csv(files[0])
        if df.empty:
            return None
        return {
            "filename": os.path.basename(files[0]),
            "columns": [str(c) for c in df.columns.tolist()],
            "total_rows": int(len(df)),
            "tail_records": df.tail(max_rows).fillna("").to_dict(orient="records"),
        }
    except Exception:
        return None
