from app.services.water_service import predict_water_storage, get_water_model_status
from app.services.electricity_service import predict_electricity_demand, get_electricity_model_status
from app.services.food_service import predict_food_production, get_food_model_status
from app.services.dependency_service import build_dependency_graph, compute_cascade_impact
from app.services.allocation_service import generate_allocation_recommendation
from app.services.simulation_service import run_scenario_simulation
from app.services.dataset_service import process_csv_upload, get_dataset_detail
from app.services.report_service import generate_report
from app.services.seed_service import seed_initial_data

__all__ = [
    "predict_water_storage",
    "get_water_model_status",
    "predict_electricity_demand",
    "get_electricity_model_status",
    "predict_food_production",
    "get_food_model_status",
    "build_dependency_graph",
    "compute_cascade_impact",
    "generate_allocation_recommendation",
    "run_scenario_simulation",
    "process_csv_upload",
    "get_dataset_detail",
    "generate_report",
    "seed_initial_data",
]
