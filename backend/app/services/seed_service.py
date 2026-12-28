"""Safe local development seeder for resourcetwin_db (MySQL).

Populates only empty tables using the exact 10-table schema:
- users (demo accounts)
- datasets (metadata & file paths of existing CSVs on disk, NOT bulk CSV records)
- model_metrics (existing evaluation metrics from water_model_results.csv & electricity_model_results.csv)
- resource_dependencies (default cross-resource links)
"""

import os
import pandas as pd
from flask import current_app
from werkzeug.security import generate_password_hash
from app.models import (
    db,
    User,
    Dataset,
    ModelMetric,
    ResourceDependency,
)


def _count_csv_rows(path):
    try:
        with open(path, "r", encoding="utf-8", errors="ignore") as fh:
            return max(0, sum(1 for _ in fh) - 1)
    except Exception:
        return 0


def seed_initial_data():
    """Seed initial metadata, metrics, and demo users if tables are empty."""
    if User.query.count() == 0:
        demo_users = [
            User(
                name="System Administrator",
                email="admin@resourcetwin.local",
                password_hash=generate_password_hash("Admin@123"),
                role="admin",
                account_status="active",
            ),
            User(
                name="Priya Sharma",
                email="analyst@resourcetwin.local",
                password_hash=generate_password_hash("Analyst@123"),
                role="analyst",
                account_status="active",
            ),
            User(
                name="Rajesh Rao",
                email="authority@resourcetwin.local",
                password_hash=generate_password_hash("Authority@123"),
                role="authority",
                account_status="active",
            ),
            User(
                name="Ananya Nair",
                email="citizen@resourcetwin.local",
                password_hash=generate_password_hash("Citizen@123"),
                role="citizen",
                account_status="active",
            ),
        ]
        db.session.add_all(demo_users)
        db.session.commit()

    # Ensure demo Farmer account exists idempotently (even on already-seeded databases)
    if not User.query.filter_by(email="farmer@resourcetwin.local").first():
        db.session.add(
            User(
                name="Ramesh Gowda",
                email="farmer@resourcetwin.local",
                password_hash=generate_password_hash("Farmer@123"),
                role="farmer",
                account_status="active",
            )
        )
        db.session.commit()

    if Dataset.query.count() == 0:
        ds_dir = current_app.config.get("MINI_PROJECT_DATASETS_DIR", "")
        proc_dir = current_app.config.get("MINI_PROJECT_PROCESSED_DIR", "")
        candidates = [
            ("INDIAN RESERVERVOIR WATER STORAGE DATASET.csv", "water", os.path.join(ds_dir, "INDIAN RESERVERVOIR WATER STORAGE DATASET.csv")),
            ("cleaned_water_data.csv", "water", os.path.join(proc_dir, "cleaned_water_data.csv")),
            ("india_yearly_full_release_long_format.csv", "electricity", os.path.join(ds_dir, "india_yearly_full_release_long_format.csv")),
            ("electricity_processed.csv", "electricity", os.path.join(proc_dir, "electricity_processed.csv")),
        ]
        for name, rtype, fpath in candidates:
            if fpath and os.path.isfile(fpath):
                db.session.add(
                    Dataset(
                        dataset_name=name,
                        resource_type=rtype,
                        file_path=fpath,
                        file_type="csv",
                        record_count=_count_csv_rows(fpath),
                        upload_status="validated",
                    )
                )
        db.session.commit()

    if ModelMetric.query.count() == 0:
        models_dir = current_app.config.get("MINI_PROJECT_MODELS_DIR", "")
        water_csv = os.path.join(models_dir, "water_model_results.csv")
        if os.path.isfile(water_csv):
            df_w = pd.read_csv(water_csv, index_col=0)
            for model_name, row in df_w.iterrows():
                db.session.add(
                    ModelMetric(
                        resource_type="water",
                        model_name=str(model_name),
                        mae=float(row["MAE"]),
                        rmse=float(row["RMSE"]),
                        r2_score=float(row["R2"]),
                    )
                )
        elec_csv = os.path.join(models_dir, "electricity_model_results.csv")
        if os.path.isfile(elec_csv):
            df_e = pd.read_csv(elec_csv)
            for _, row in df_e.iterrows():
                db.session.add(
                    ModelMetric(
                        resource_type="electricity",
                        model_name=str(row["Model"]),
                        mae=float(row["MAE"]),
                        rmse=float(row["RMSE"]),
                        r2_score=float(row["R2"]),
                    )
                )
        db.session.commit()

    if ResourceDependency.query.count() == 0:
        deps = [
            ResourceDependency(
                source_resource="water",
                target_resource="electricity",
                impact_factor=0.65,
                dependency_description="Hydropower generation and thermal plant cooling depend on reservoir water levels.",
            ),
            ResourceDependency(
                source_resource="electricity",
                target_resource="water",
                impact_factor=0.55,
                dependency_description="Water treatment, pumping, and lift irrigation depend on grid electricity availability.",
            ),
            ResourceDependency(
                source_resource="water",
                target_resource="food",
                impact_factor=0.80,
                dependency_description="Agricultural crop yield depends heavily on irrigation and reservoir water storage.",
            ),
        ]
        db.session.add_all(deps)
        db.session.commit()
