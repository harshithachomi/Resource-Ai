"""Configurable thresholds and operational assumptions for shortage detection,
resource dependencies, and smart allocation recommendations.
"""

SHORTAGE_THRESHOLDS = {
    "water": {
        "unit": "%",
        "high_risk_below": 40.0,    # Reservoir storage < 40% -> High shortage risk
        "medium_risk_below": 60.0,  # Reservoir storage 40-60% -> Medium shortage risk
        "target_safe_level": 75.0,
    },
    "electricity": {
        "unit": "MW",
        "high_utilization_above": 92.0,    # Demand >= 92% of supply capacity -> High risk
        "medium_utilization_above": 80.0,  # Demand 80-92% of supply capacity -> Medium risk
        "reserve_margin_percent": 15.0,
    },
    "food": {
        "unit": "Tons",
        "high_deficit_below_percent": -15.0,   # >=15% below historical average -> High risk
        "medium_deficit_below_percent": -5.0,  # 5-15% below historical average -> Medium risk
    },
}

ALLOCATION_PRIORITIES = {
    "water": [
        {"sector": "Domestic & Drinking", "priority": 1, "min_share": 0.40},
        {"sector": "Agriculture & Irrigation", "priority": 2, "min_share": 0.35},
        {"sector": "Industrial & Cooling", "priority": 3, "min_share": 0.15},
        {"sector": "Ecological Reserve", "priority": 4, "min_share": 0.10},
    ],
    "electricity": [
        {"sector": "Critical Infrastructure & Hospitals", "priority": 1, "min_share": 0.30},
        {"sector": "Residential Grid", "priority": 2, "min_share": 0.35},
        {"sector": "Agricultural Pumping", "priority": 3, "min_share": 0.15},
        {"sector": "Commercial & Industrial", "priority": 4, "min_share": 0.20},
    ],
    "food": [
        {"sector": "Public Distribution & Nutrition", "priority": 1, "min_share": 0.50},
        {"sector": "Regional Buffer Stock", "priority": 2, "min_share": 0.25},
        {"sector": "Local Markets", "priority": 3, "min_share": 0.20},
        {"sector": "Processing & Export", "priority": 4, "min_share": 0.05},
    ],
}

ALLOWED_ROLES = [
    "Admin",
    "Resource Analyst",
    "Government / Resource Authority",
    "Citizen",
]
