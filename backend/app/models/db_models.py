from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(150), nullable=False, unique=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(
        db.Enum("admin", "analyst", "authority", "citizen", "farmer", name="user_roles"),
        nullable=False,
        default="citizen",
    )
    account_status = db.Column(
        db.Enum("active", "inactive", name="account_statuses"),
        nullable=True,
        default="active",
    )
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=True, default=utcnow, onupdate=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "full_name": self.name,
            "email": self.email,
            "role": self.role,
            "account_status": self.account_status,
            "is_active": self.account_status == "active",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Dataset(db.Model):
    __tablename__ = "datasets"

    id = db.Column(db.Integer, primary_key=True)
    dataset_name = db.Column(db.String(200), nullable=False)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="dataset_resource_types"),
        nullable=False,
    )
    file_path = db.Column(db.String(500), nullable=False)
    file_type = db.Column(db.String(20), nullable=True, default="csv")
    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    record_count = db.Column(db.Integer, nullable=True, default=0)
    upload_status = db.Column(
        db.Enum("uploaded", "validated", "failed", name="dataset_upload_status"),
        nullable=True,
        default="uploaded",
    )
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "dataset_name": self.dataset_name,
            "filename": self.dataset_name,
            "resource_type": self.resource_type,
            "file_path": self.file_path,
            "file_type": self.file_type,
            "uploaded_by": self.uploaded_by,
            "record_count": self.record_count,
            "row_count": self.record_count,
            "upload_status": self.upload_status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Prediction(db.Model):
    __tablename__ = "predictions"

    id = db.Column(db.BigInteger, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="prediction_resource_types"),
        nullable=False,
    )
    region = db.Column(db.String(150), nullable=True)
    prediction_date = db.Column(db.Date, nullable=True)
    predicted_value = db.Column(db.Float, nullable=False)
    actual_value = db.Column(db.Float, nullable=True)
    unit = db.Column(db.String(50), nullable=True)
    model_version = db.Column(db.String(100), nullable=True)
    input_data = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "resource_type": self.resource_type,
            "region": self.region,
            "region_or_location": self.region,
            "prediction_date": self.prediction_date.isoformat() if self.prediction_date else None,
            "predicted_value": float(self.predicted_value),
            "actual_value": float(self.actual_value) if self.actual_value is not None else None,
            "unit": self.unit,
            "model_version": self.model_version,
            "input_data": self.input_data,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ModelMetric(db.Model):
    __tablename__ = "model_metrics"

    id = db.Column(db.Integer, primary_key=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="metric_resource_types"),
        nullable=False,
    )
    model_name = db.Column(db.String(150), nullable=False)
    mae = db.Column(db.Float, nullable=True)
    rmse = db.Column(db.Float, nullable=True)
    r2_score = db.Column(db.Float, nullable=True)
    evaluated_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "resource_type": self.resource_type,
            "model_name": self.model_name,
            "mae": self.mae,
            "rmse": self.rmse,
            "r2_score": self.r2_score,
            "evaluated_at": self.evaluated_at.isoformat() if self.evaluated_at else None,
        }


class ShortageAlert(db.Model):
    __tablename__ = "shortage_alerts"

    id = db.Column(db.Integer, primary_key=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="alert_resource_types"), nullable=False
    )
    region = db.Column(db.String(150), nullable=False)
    risk_level = db.Column(
        db.Enum("critical", "high", "medium", "low", name="alert_risk_levels"), nullable=False
    )
    alert_message = db.Column(db.Text, nullable=True)
    expected_date = db.Column(db.Date, nullable=True)
    status = db.Column(
        db.Enum("active", "reviewed", "resolved", name="alert_status"),
        nullable=True,
        default="active",
    )
    prediction_id = db.Column(
        db.BigInteger, db.ForeignKey("predictions.id", ondelete="SET NULL"), nullable=True
    )
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "resource_type": self.resource_type,
            "region": self.region,
            "risk_level": self.risk_level,
            "alert_message": self.alert_message,
            "expected_date": self.expected_date.isoformat() if self.expected_date else None,
            "status": self.status,
            "prediction_id": self.prediction_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ResourceDependency(db.Model):
    __tablename__ = "resource_dependencies"

    id = db.Column(db.Integer, primary_key=True)
    source_resource = db.Column(
        db.Enum("water", "electricity", "food", name="dep_source_types"), nullable=False
    )
    target_resource = db.Column(
        db.Enum("water", "electricity", "food", name="dep_target_types"), nullable=False
    )
    dependency_description = db.Column(db.Text, nullable=True)
    impact_factor = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "source_resource": self.source_resource,
            "target_resource": self.target_resource,
            "dependency_description": self.dependency_description,
            "impact_factor": self.impact_factor,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AllocationPlan(db.Model):
    __tablename__ = "allocation_plans"

    id = db.Column(db.Integer, primary_key=True)
    region = db.Column(db.String(150), nullable=False)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="alloc_resource_types"), nullable=False
    )
    current_allocation = db.Column(db.Float, nullable=True)
    recommended_allocation = db.Column(db.Float, nullable=True)
    unit = db.Column(db.String(50), nullable=True)
    recommendation_reason = db.Column(db.Text, nullable=True)
    status = db.Column(
        db.Enum("pending", "approved", "rejected", name="alloc_status"),
        nullable=True,
        default="pending",
    )
    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)
    reviewed_at = db.Column(db.DateTime, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "region": self.region,
            "resource_type": self.resource_type,
            "current_allocation": self.current_allocation,
            "recommended_allocation": self.recommended_allocation,
            "unit": self.unit,
            "recommendation_reason": self.recommendation_reason,
            "status": self.status,
            "created_by": self.created_by,
            "reviewed_by": self.reviewed_by,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class SimulationResult(db.Model):
    __tablename__ = "simulation_results"

    id = db.Column(db.Integer, primary_key=True)
    scenario_name = db.Column(db.String(200), nullable=True)
    region = db.Column(db.String(150), nullable=True)
    input_parameters = db.Column(db.JSON, nullable=True)
    simulation_output = db.Column(db.JSON, nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "scenario_name": self.scenario_name,
            "region": self.region,
            "input_parameters": self.input_parameters,
            "simulation_output": self.simulation_output,
            "created_by": self.created_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Report(db.Model):
    __tablename__ = "reports"

    id = db.Column(db.Integer, primary_key=True)
    report_name = db.Column(db.String(200), nullable=False)
    report_type = db.Column(db.String(100), nullable=True)
    file_path = db.Column(db.String(500), nullable=True)
    generated_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "report_name": self.report_name,
            "report_type": self.report_type,
            "file_path": self.file_path,
            "generated_by": self.generated_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ActivityLog(db.Model):
    __tablename__ = "activity_logs"

    id = db.Column(db.BigInteger, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)


# =============================================================================
# UPGRADE TABLES (created non-destructively; existing 10 tables untouched)
# =============================================================================


class ResourceThreshold(db.Model):
    __tablename__ = "resource_thresholds"

    id = db.Column(db.Integer, primary_key=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", "consumption", "cost", name="threshold_resource_types"),
        nullable=False,
    )
    metric_key = db.Column(db.String(80), nullable=False)
    region = db.Column(db.String(120), nullable=False, default="All Regions")
    direction = db.Column(
        db.Enum("below", "above", name="threshold_directions"),
        nullable=False,
        default="below",
    )
    danger_threshold = db.Column(db.Float, nullable=False)
    warning_threshold = db.Column(db.Float, nullable=False)
    unit = db.Column(db.String(40), nullable=False)
    description = db.Column(db.Text, nullable=True)
    updated_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_at = db.Column(db.DateTime, nullable=True, default=utcnow, onupdate=utcnow)

    __table_args__ = (
        db.UniqueConstraint("resource_type", "metric_key", "region", name="uq_threshold_res_metric_region"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "resource_type": self.resource_type,
            "metric_key": self.metric_key,
            "region": self.region,
            "direction": self.direction,
            "danger_threshold": float(self.danger_threshold),
            "warning_threshold": float(self.warning_threshold),
            "unit": self.unit,
            "description": self.description,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class ResourceTariff(db.Model):
    __tablename__ = "resource_tariffs"

    id = db.Column(db.Integer, primary_key=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="tariff_resource_types"),
        nullable=False,
    )
    region = db.Column(db.String(120), nullable=False, default="Karnataka")
    category = db.Column(db.String(100), nullable=False, default="Standard")
    rate_per_unit = db.Column(db.Float, nullable=False)
    currency = db.Column(db.String(10), nullable=False, default="INR")
    unit = db.Column(db.String(40), nullable=False)
    source = db.Column(db.String(200), nullable=False)
    effective_date = db.Column(db.Date, nullable=True)
    is_configured_by_user = db.Column(db.Boolean, nullable=False, default=True)
    updated_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=True, default=utcnow, onupdate=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "resource_type": self.resource_type,
            "region": self.region,
            "category": self.category,
            "rate_per_unit": float(self.rate_per_unit),
            "currency": self.currency,
            "unit": self.unit,
            "source": self.source,
            "effective_date": self.effective_date.isoformat() if self.effective_date else None,
            "is_configured_by_user": bool(self.is_configured_by_user),
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class ResourceCostEstimate(db.Model):
    __tablename__ = "resource_cost_estimates"

    id = db.Column(db.BigInteger, primary_key=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="cost_resource_types"),
        nullable=False,
    )
    region = db.Column(db.String(120), nullable=False)
    district = db.Column(db.String(120), nullable=True)
    category = db.Column(db.String(100), nullable=True)
    crop_name = db.Column(db.String(100), nullable=True)
    season = db.Column(db.String(50), nullable=True)
    month_label = db.Column(db.String(20), nullable=True)
    year_num = db.Column(db.Integer, nullable=True)
    input_quantity = db.Column(db.Float, nullable=False)
    unit = db.Column(db.String(40), nullable=False)
    applied_rate = db.Column(db.Float, nullable=False)
    currency = db.Column(db.String(10), nullable=False, default="INR")
    estimated_cost = db.Column(db.Float, nullable=False)
    tariff_source = db.Column(db.String(200), nullable=True)
    calculation_method = db.Column(db.String(120), nullable=False, default="calculated_estimate")
    breakdown_json = db.Column(db.JSON, nullable=True)
    danger_status = db.Column(db.String(20), nullable=True, default="SAFE")
    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "resource_type": self.resource_type,
            "region": self.region,
            "district": self.district,
            "category": self.category,
            "crop_name": self.crop_name,
            "season": self.season,
            "month_label": self.month_label,
            "year_num": self.year_num,
            "input_quantity": float(self.input_quantity),
            "unit": self.unit,
            "applied_rate": float(self.applied_rate),
            "currency": self.currency,
            "estimated_cost": float(self.estimated_cost),
            "tariff_source": self.tariff_source,
            "calculation_method": self.calculation_method,
            "breakdown": self.breakdown_json or {},
            "danger_status": self.danger_status or "SAFE",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class DatasetSource(db.Model):
    __tablename__ = "dataset_sources"

    id = db.Column(db.Integer, primary_key=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", "weather", "population", name="source_resource_types"),
        nullable=False,
    )
    source_name = db.Column(db.String(200), nullable=False)
    organization = db.Column(db.String(200), nullable=True)
    source_url = db.Column(db.String(500), nullable=True)
    ingestion_mode = db.Column(
        db.Enum("api", "csv_import", "manual_upload", name="source_ingestion_modes"),
        nullable=False,
        default="csv_import",
    )
    local_file_path = db.Column(db.String(500), nullable=True)
    coverage = db.Column(db.String(250), nullable=True)
    record_count = db.Column(db.Integer, nullable=True, default=0)
    status = db.Column(
        db.Enum("live", "recently_updated", "historical", "update_failed", name="source_statuses"),
        nullable=False,
        default="historical",
    )
    last_updated_at = db.Column(db.DateTime, nullable=True)
    last_error = db.Column(db.Text, nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "resource_type": self.resource_type,
            "source_name": self.source_name,
            "organization": self.organization,
            "source_url": self.source_url,
            "ingestion_mode": self.ingestion_mode,
            "local_file_path": self.local_file_path,
            "coverage": self.coverage,
            "record_count": self.record_count,
            "status": self.status,
            "last_updated_at": self.last_updated_at.isoformat() if self.last_updated_at else None,
            "last_error": self.last_error,
            "notes": self.notes,
        }


class DatasetUpdateLog(db.Model):
    __tablename__ = "dataset_update_logs"

    id = db.Column(db.BigInteger, primary_key=True)
    source_id = db.Column(db.Integer, db.ForeignKey("dataset_sources.id", ondelete="SET NULL"), nullable=True)
    source_name = db.Column(db.String(200), nullable=False)
    status = db.Column(
        db.Enum("success", "failed", "skipped", name="update_log_statuses"),
        nullable=False,
    )
    records_checked = db.Column(db.Integer, nullable=True, default=0)
    duplicates_found = db.Column(db.Integer, nullable=True, default=0)
    missing_values_found = db.Column(db.Integer, nullable=True, default=0)
    message = db.Column(db.Text, nullable=True)
    triggered_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "source_id": self.source_id,
            "source_name": self.source_name,
            "status": self.status,
            "records_checked": self.records_checked,
            "duplicates_found": self.duplicates_found,
            "missing_values_found": self.missing_values_found,
            "message": self.message,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AnomalyRecord(db.Model):
    __tablename__ = "anomaly_records"

    id = db.Column(db.BigInteger, primary_key=True)
    resource_type = db.Column(
        db.Enum("water", "electricity", "food", name="anomaly_resource_types"),
        nullable=False,
    )
    region = db.Column(db.String(150), nullable=False)
    entity_label = db.Column(db.String(180), nullable=True)
    detected_value = db.Column(db.Float, nullable=False)
    baseline_mean = db.Column(db.Float, nullable=False)
    baseline_std = db.Column(db.Float, nullable=True)
    z_score = db.Column(db.Float, nullable=False)
    unit = db.Column(db.String(40), nullable=False)
    severity = db.Column(
        db.Enum("WARNING", "CRITICAL", name="anomaly_severities"),
        nullable=False,
    )
    detection_date = db.Column(db.Date, nullable=True)
    explanation = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "resource_type": self.resource_type,
            "region": self.region,
            "entity_label": self.entity_label,
            "detected_value": float(self.detected_value),
            "baseline_mean": float(self.baseline_mean),
            "baseline_std": float(self.baseline_std) if self.baseline_std is not None else None,
            "z_score": float(self.z_score),
            "unit": self.unit,
            "severity": self.severity,
            "detection_date": self.detection_date.isoformat() if self.detection_date else None,
            "explanation": self.explanation,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class NotificationRecord(db.Model):
    __tablename__ = "notification_records"

    id = db.Column(db.BigInteger, primary_key=True)
    category = db.Column(
        db.Enum("shortage", "danger", "anomaly", "prediction", "dataset", "system", name="notif_categories"),
        nullable=False,
        default="system",
    )
    severity = db.Column(
        db.Enum("SAFE", "WARNING", "CRITICAL", "INFO", name="notif_severities"),
        nullable=False,
        default="INFO",
    )
    resource_type = db.Column(db.String(40), nullable=True)
    region = db.Column(db.String(150), nullable=True)
    title = db.Column(db.String(200), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "category": self.category,
            "severity": self.severity,
            "resource_type": self.resource_type,
            "region": self.region,
            "title": self.title,
            "message": self.message,
            "is_read": bool(self.is_read),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class CropRecommendation(db.Model):
    __tablename__ = "crop_recommendations"

    id = db.Column(db.BigInteger, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    state = db.Column(db.String(120), nullable=False)
    district = db.Column(db.String(120), nullable=True)
    season = db.Column(db.String(60), nullable=False)
    land_area_ha = db.Column(db.Float, nullable=False)
    irrigation_available = db.Column(db.Boolean, nullable=True)
    recommendations_json = db.Column(db.JSON, nullable=False)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=True, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "state": self.state,
            "district": self.district,
            "season": self.season,
            "land_area_ha": float(self.land_area_ha),
            "irrigation_available": self.irrigation_available,
            "recommendations": self.recommendations_json or [],
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
