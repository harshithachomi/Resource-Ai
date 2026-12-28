
import pandas as pd
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

WATER_FILE = BASE_DIR / "processed_data" / "water_with_states.csv"
DEMAND_FILE = BASE_DIR / "processed_data" / "state_resource_demand.csv"

OUTPUT_FILE = BASE_DIR / "processed_data" / "water_demand_availability.csv"

# Load datasets
water = pd.read_csv(WATER_FILE)
demand = pd.read_csv(DEMAND_FILE)

water["Date"] = pd.to_datetime(water["Date"], errors="coerce")
water["Year"] = water["Date"].dt.year

# Keep records with valid state and capacity
water = water.dropna(
    subset=["State", "Year", "Storage", "Live_capacity_FRL"]
)

# Calculate reservoir availability percentage
water["Storage_Percentage"] = (
    water["Storage"] / water["Live_capacity_FRL"]
) * 100

# Aggregate reservoir data by state and year
availability = (
    water.groupby(["State", "Year"])
    .agg(
        Average_Storage_Percentage=("Storage_Percentage", "mean"),
        Total_Storage=("Storage", "mean"),
        Total_Live_Capacity=("Live_capacity_FRL", "mean"),
        Reservoir_Count=("Reservoir_name", "nunique")
    )
    .reset_index()
)

# Merge with estimated water demand
result = pd.merge(
    demand,
    availability,
    on=["State", "Year"],
    how="inner"
)

# Categorize reservoir storage condition
result["Water_Availability_Status"] = pd.cut(
    result["Average_Storage_Percentage"],
    bins=[-1, 25, 50, 75, 1000],
    labels=["Critical", "Low", "Moderate", "High"]
)

result.to_csv(OUTPUT_FILE, index=False)

print("Water demand and reservoir availability analysis completed!")
print("Final dataset shape:", result.shape)
print("States:", result["State"].nunique())
print("Years:", sorted(result["Year"].unique()))
print("Saved:", OUTPUT_FILE)
print(result.head(5).to_string(index=False))
