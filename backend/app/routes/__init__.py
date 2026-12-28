from app.routes.auth_routes import auth_bp
from app.routes.dashboard_routes import dashboard_bp
from app.routes.water_routes import water_bp
from app.routes.electricity_routes import electricity_bp
from app.routes.food_routes import food_bp
from app.routes.analytics_routes import analytics_bp
from app.routes.alerts_routes import alerts_bp
from app.routes.dependency_routes import dependency_bp
from app.routes.allocation_routes import allocation_bp
from app.routes.simulation_routes import simulation_bp
from app.routes.datasets_routes import datasets_bp
from app.routes.reports_routes import reports_bp
from app.routes.users_routes import users_bp
from app.routes.threshold_routes import threshold_bp
from app.routes.cost_routes import cost_bp
from app.routes.live_data_routes import live_data_bp
from app.routes.anomaly_routes import anomaly_bp
from app.routes.notification_routes import notification_bp
from app.routes.assistant_routes import assistant_bp
from app.routes.farmer_routes import farmer_bp

ALL_BLUEPRINTS = [
    auth_bp,
    dashboard_bp,
    water_bp,
    electricity_bp,
    food_bp,
    analytics_bp,
    alerts_bp,
    dependency_bp,
    allocation_bp,
    simulation_bp,
    datasets_bp,
    reports_bp,
    users_bp,
    threshold_bp,
    cost_bp,
    live_data_bp,
    anomaly_bp,
    notification_bp,
    assistant_bp,
    farmer_bp,
]
