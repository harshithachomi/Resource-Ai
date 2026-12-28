
import pandas as pd
import matplotlib.pyplot as plt
from pathlib import Path

# ==========================================
# PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

POP_FILE = BASE_DIR / "processed_data" / "state_resource_demand.csv"
ELEC_FILE = BASE_DIR / "processed_data" / "electricity_processed.csv"

OUTPUT_FILE = BASE_DIR / "processed_data" / "electricity_demand_supply_analysis.csv"
GRAPH_DIR = BASE_DIR / "graphs"
GRAPH_DIR.mkdir(exist_ok=True)

# ==========================================
# LOAD DATA
# ==========================================

population = pd.read_csv(POP_FILE)
electricity = pd.read_csv(ELEC_FILE)

# Standardize state names
population["State"] = population["State"].str.strip()
electricity["State"] = electricity["State"].str.strip()

electricity["State"] = electricity["State"].replace({
    "Andaman and Nicobar": "Andaman and Nicobar Islands"
})

# Exclude non-state aggregate
electricity = electricity[electricity["State"] != "Others"].copy()

# Compare only overlapping years
population = population[
    population["Year"].between(2019, 2024)
].copy()

# ==========================================
# SELECT ELECTRICITY GENERATION
# ==========================================

GENERATION_COL = (
    "Electricity generation_Total_Total Generation_GWh"
)

if GENERATION_COL not in electricity.columns:
    raise ValueError(
        f"Generation column not found: {GENERATION_COL}"
    )

electricity[GENERATION_COL] = pd.to_numeric(
    electricity[GENERATION_COL],
    errors="coerce"
)

population["Estimated_Electricity_Demand_GWh"] = pd.to_numeric(
    population["Estimated_Electricity_Demand_GWh"],
    errors="coerce"
)

# ==========================================
# MERGE
# ==========================================

merged = pd.merge(
    population,
    electricity[["State", "Year", GENERATION_COL]],
    on=["State", "Year"],
    how="inner"
)

merged.rename(
    columns={
        GENERATION_COL: "Electricity_Generation_GWh"
    },
    inplace=True
)

# ==========================================
# DEMAND-SUPPLY INDICATORS
# ==========================================

merged["Generation_Difference_GWh"] = (
    merged["Electricity_Generation_GWh"]
    - merged["Estimated_Electricity_Demand_GWh"]
)

merged["Generation_to_Demand_Ratio"] = (
    merged["Electricity_Generation_GWh"]
    / merged["Estimated_Electricity_Demand_GWh"].replace(0, pd.NA)
)

# These are indicative comparisons, not confirmed shortages
merged["Comparison_Status"] = merged[
    "Generation_Difference_GWh"
].apply(
    lambda x: "Generation below estimated demand"
    if pd.notna(x) and x < 0
    else "Generation above or equal to estimated demand"
    if pd.notna(x)
    else "Insufficient data"
)

# ==========================================
# SAVE RESULTS
# ==========================================

merged.to_csv(OUTPUT_FILE, index=False)

print("Electricity demand and generation integration completed!")
print("Merged dataset shape:", merged.shape)
print("States:", merged["State"].nunique())
print("Years:", sorted(merged["Year"].unique()))
print("Saved:", OUTPUT_FILE)

print("\nSample results:")
print(
    merged[
        [
            "State",
            "Year",
            "Estimated_Electricity_Demand_GWh",
            "Electricity_Generation_GWh",
            "Generation_Difference_GWh"
        ]
    ].head(10).to_string(index=False)
)

# ==========================================
# INDIA-WIDE ANNUAL COMPARISON
# ==========================================

india = merged.groupby("Year", as_index=False).agg({
    "Estimated_Electricity_Demand_GWh": "sum",
    "Electricity_Generation_GWh": "sum"
})

india["Generation_Difference_GWh"] = (
    india["Electricity_Generation_GWh"]
    - india["Estimated_Electricity_Demand_GWh"]
)

india.to_csv(
    BASE_DIR / "processed_data" / "india_electricity_comparison.csv",
    index=False
)

plt.figure(figsize=(10, 6))
plt.plot(
    india["Year"],
    india["Estimated_Electricity_Demand_GWh"],
    marker="o",
    label="Estimated Electricity Demand"
)
plt.plot(
    india["Year"],
    india["Electricity_Generation_GWh"],
    marker="o",
    label="Electricity Generation"
)

plt.title("India: Estimated Electricity Demand vs Generation")
plt.xlabel("Year")
plt.ylabel("Electricity (GWh)")
plt.legend()
plt.grid(True)
plt.tight_layout()
plt.savefig(GRAPH_DIR / "india_electricity_demand_vs_generation.png")
plt.close()

print("\nIndia comparison graph saved!")
