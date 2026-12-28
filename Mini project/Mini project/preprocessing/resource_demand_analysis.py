
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

from pathlib import Path

# ==========================================
# PATH CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = BASE_DIR / "processed_data" / "population_processed.csv"

OUTPUT_DIR = BASE_DIR / "processed_data"
GRAPH_DIR = BASE_DIR / "graphs"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
GRAPH_DIR.mkdir(parents=True, exist_ok=True)


# ==========================================
# CONFIGURABLE PLANNING ASSUMPTIONS
# ==========================================

WATER_LPCD = 100
# Litres per person per day

ELECTRICITY_KWH_PER_PERSON = 1200
# kWh per person per year


# ==========================================
# LOAD POPULATION DATA
# ==========================================

print("Loading processed population data...")

df = pd.read_csv(INPUT_FILE)

print("Dataset shape:", df.shape)

required_columns = ["State", "Year", "Population"]

for col in required_columns:
    if col not in df.columns:
        raise ValueError(f"Required column missing: {col}")

df["Year"] = pd.to_numeric(df["Year"], errors="coerce")
df["Population"] = pd.to_numeric(
    df["Population"], errors="coerce"
)

df = df.dropna(
    subset=["State", "Year", "Population"]
)

df = df[df["Population"] > 0].copy()

df["Year"] = df["Year"].astype(int)


# ==========================================
# CALCULATE WATER DEMAND
# ==========================================

# Population * litres per person per day
# Divide by 1,000,000 to convert litres to million litres.

df["Estimated_Water_Demand_MLD"] = (
    df["Population"] * WATER_LPCD / 1_000_000
)

# Convert MLD into million cubic metres per year.
df["Estimated_Water_Demand_MCM_Year"] = (
    df["Estimated_Water_Demand_MLD"] * 365 / 1000
)


# ==========================================
# CALCULATE ELECTRICITY DEMAND
# ==========================================

# Population * kWh per person per year.
# Divide by 1,000,000 to convert kWh into GWh.

df["Estimated_Electricity_Demand_GWh"] = (
    df["Population"] * ELECTRICITY_KWH_PER_PERSON
    / 1_000_000
)


# ==========================================
# ADD ASSUMPTION COLUMNS
# ==========================================

df["Water_LPCD_Assumption"] = WATER_LPCD

df["Electricity_kWh_Per_Person_Assumption"] = (
    ELECTRICITY_KWH_PER_PERSON
)


# ==========================================
# SORT DATA
# ==========================================

df = df.sort_values(
    ["State", "Year"]
).reset_index(drop=True)


# ==========================================
# SEPARATE INDIA AND STATES
# ==========================================

india = df[
    df["State"].str.strip().str.lower() == "india"
].copy()

states = df[
    df["State"].str.strip().str.lower() != "india"
].copy()


# ==========================================
# SAVE ANALYSIS DATA
# ==========================================

state_output = (
    OUTPUT_DIR / "state_resource_demand.csv"
)

india_output = (
    OUTPUT_DIR / "india_resource_demand.csv"
)

df.to_csv(
    OUTPUT_DIR / "resource_demand_all_locations.csv",
    index=False
)

states.to_csv(state_output, index=False)

india.to_csv(india_output, index=False)

print("\nResource demand calculations completed!")

print("State records:", len(states))
print("India records:", len(india))

print("\nWater assumption:", WATER_LPCD, "LPCD")

print(
    "Electricity assumption:",
    ELECTRICITY_KWH_PER_PERSON,
    "kWh/person/year"
)


# ==========================================
# GRAPH 1: INDIA WATER DEMAND
# ==========================================

if not india.empty:

    plt.figure(figsize=(10, 6))

    plt.plot(
        india["Year"],
        india["Estimated_Water_Demand_MLD"],
        marker="o"
    )

    plt.title("Estimated India Water Demand (2011–2036)")
    plt.xlabel("Year")
    plt.ylabel("Water Demand (MLD)")
    plt.grid(True)
    plt.tight_layout()

    plt.savefig(
        GRAPH_DIR / "india_water_demand.png",
        dpi=300
    )

    plt.close()


# ==========================================
# GRAPH 2: INDIA ELECTRICITY DEMAND
# ==========================================

if not india.empty:

    plt.figure(figsize=(10, 6))

    plt.plot(
        india["Year"],
        india["Estimated_Electricity_Demand_GWh"],
        marker="o"
    )

    plt.title(
        "Estimated India Electricity Demand (2011–2036)"
    )

    plt.xlabel("Year")
    plt.ylabel("Electricity Demand (GWh/year)")
    plt.grid(True)
    plt.tight_layout()

    plt.savefig(
        GRAPH_DIR / "india_electricity_demand.png",
        dpi=300
    )

    plt.close()


# ==========================================
# GRAPH 3: TOP 10 STATES - WATER DEMAND
# ==========================================

latest_year = states["Year"].max()

latest_states = states[
    states["Year"] == latest_year
].copy()

top_water = latest_states.nlargest(
    10, "Estimated_Water_Demand_MLD"
)

plt.figure(figsize=(12, 6))

plt.bar(
    top_water["State"],
    top_water["Estimated_Water_Demand_MLD"]
)

plt.title(
    f"Top 10 States - Estimated Water Demand ({latest_year})"
)

plt.xlabel("State")
plt.ylabel("Water Demand (MLD)")
plt.xticks(rotation=45, ha="right")
plt.grid(axis="y")
plt.tight_layout()

plt.savefig(
    GRAPH_DIR / "top_states_water_demand.png",
    dpi=300
)

plt.close()


# ==========================================
# GRAPH 4: TOP 10 STATES - ELECTRICITY DEMAND
# ==========================================

top_electricity = latest_states.nlargest(
    10, "Estimated_Electricity_Demand_GWh"
)

plt.figure(figsize=(12, 6))

plt.bar(
    top_electricity["State"],
    top_electricity["Estimated_Electricity_Demand_GWh"]
)

plt.title(
    f"Top 10 States - Estimated Electricity Demand ({latest_year})"
)

plt.xlabel("State")
plt.ylabel("Electricity Demand (GWh/year)")
plt.xticks(rotation=45, ha="right")
plt.grid(axis="y")
plt.tight_layout()

plt.savefig(
    GRAPH_DIR / "top_states_electricity_demand.png",
    dpi=300
)

plt.close()


# ==========================================
# GRAPH 5: POPULATION VS WATER DEMAND
# ==========================================

if not india.empty:

    plt.figure(figsize=(9, 6))

    plt.scatter(
        india["Population"] / 1_000_000,
        india["Estimated_Water_Demand_MLD"]
    )

    plt.title("India Population vs Estimated Water Demand")
    plt.xlabel("Population (Millions)")
    plt.ylabel("Water Demand (MLD)")
    plt.grid(True)
    plt.tight_layout()

    plt.savefig(
        GRAPH_DIR / "population_vs_water_demand.png",
        dpi=300
    )

    plt.close()


# ==========================================
# GRAPH 6: POPULATION VS ELECTRICITY DEMAND
# ==========================================

if not india.empty:

    plt.figure(figsize=(9, 6))

    plt.scatter(
        india["Population"] / 1_000_000,
        india["Estimated_Electricity_Demand_GWh"]
    )

    plt.title(
        "India Population vs Estimated Electricity Demand"
    )

    plt.xlabel("Population (Millions)")
    plt.ylabel("Electricity Demand (GWh/year)")
    plt.grid(True)
    plt.tight_layout()

    plt.savefig(
        GRAPH_DIR / "population_vs_electricity_demand.png",
        dpi=300
    )

    plt.close()


# ==========================================
# FINAL SUMMARY
# ==========================================

print("\n======================================")
print("RESOURCE DEMAND ANALYSIS COMPLETED")
print("======================================")

if not india.empty:

    latest = india.sort_values("Year").iloc[-1]

    print("\nLatest India projection:")

    print("Year:", int(latest["Year"]))

    print(
        "Population:",
        f"{latest['Population']:,.0f}"
    )

    print(
        "Estimated water demand:",
        f"{latest['Estimated_Water_Demand_MLD']:,.2f} MLD"
    )

    print(
        "Estimated electricity demand:",
        f"{latest['Estimated_Electricity_Demand_GWh']:,.2f} GWh/year"
    )

print("\nSaved files:")
print(state_output)
print(india_output)

print("\nGraphs saved in:")
print(GRAPH_DIR)
