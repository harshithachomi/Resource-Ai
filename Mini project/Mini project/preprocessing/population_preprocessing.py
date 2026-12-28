
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

from pathlib import Path

# ==========================================
# PATH CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = BASE_DIR / "datasets" / "india-projected-population.csv"

OUTPUT_DIR = BASE_DIR / "processed_data"
GRAPH_DIR = BASE_DIR / "graphs"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
GRAPH_DIR.mkdir(parents=True, exist_ok=True)


# ==========================================
# LOAD DATA
# ==========================================

print("Loading population dataset...")

df = pd.read_csv(INPUT_FILE)

print("Original shape:", df.shape)
print("Columns:", df.columns.tolist())


# ==========================================
# SELECT REQUIRED COLUMNS
# ==========================================

df = df[
    ["place", "indicator", "period", "value"]
].copy()

df = df.rename(columns={
    "place": "State",
    "period": "Year",
    "value": "Population"
})


# ==========================================
# CLEAN DATA
# ==========================================

df["State"] = df["State"].astype(str).str.strip()

df["Year"] = pd.to_numeric(
    df["Year"], errors="coerce"
)

df["Population"] = pd.to_numeric(
    df["Population"], errors="coerce"
)

df = df.dropna(
    subset=["State", "Year", "Population"]
)

df["Year"] = df["Year"].astype(int)

df = df[df["Population"] > 0]

df = df.drop_duplicates(
    subset=["State", "Year"]
)

# Keep only population projection records
df = df[
    df["indicator"] == "Population (projected)"
].copy()

df = df.drop(columns=["indicator"])

# Sort by state and year
df = df.sort_values(
    ["State", "Year"]
).reset_index(drop=True)


# ==========================================
# POPULATION GROWTH
# ==========================================

df["Previous_Population"] = (
    df.groupby("State")["Population"].shift(1)
)

df["Population_Change"] = (
    df["Population"] - df["Previous_Population"]
)

df["Population_Growth_Percentage"] = (
    df.groupby("State")["Population"].pct_change() * 100
)

df["Population_Growth_Percentage"] = (
    df["Population_Growth_Percentage"].replace(
        [np.inf, -np.inf], np.nan
    )
)


# ==========================================
# SAVE PROCESSED DATA
# ==========================================

OUTPUT_FILE = OUTPUT_DIR / "population_processed.csv"

df.to_csv(OUTPUT_FILE, index=False)

print("\nPopulation preprocessing completed!")
print("Final shape:", df.shape)
print("Number of locations:", df["State"].nunique())
print("Years:", df["Year"].min(), "-", df["Year"].max())

print("\nSaved:", OUTPUT_FILE)


# ==========================================
# SEPARATE INDIA AND STATES
# ==========================================

india = df[df["State"] == "India"].copy()

states = df[df["State"] != "India"].copy()

india.to_csv(
    OUTPUT_DIR / "india_population_processed.csv",
    index=False
)

states.to_csv(
    OUTPUT_DIR / "state_population_processed.csv",
    index=False
)


# ==========================================
# GRAPH 1: INDIA POPULATION GROWTH
# ==========================================

plt.figure(figsize=(10, 6))

plt.plot(
    india["Year"],
    india["Population"] / 1_000_000,
    marker="o"
)

plt.title("India Population Projection (2011–2036)")
plt.xlabel("Year")
plt.ylabel("Population (Millions)")
plt.grid(True)
plt.tight_layout()

plt.savefig(
    GRAPH_DIR / "india_population_growth.png",
    dpi=300
)

plt.close()


# ==========================================
# GRAPH 2: TOP 10 STATES BY POPULATION
# ==========================================

latest_year = states["Year"].max()

latest_population = states[
    states["Year"] == latest_year
].sort_values(
    "Population", ascending=False
).head(10)

plt.figure(figsize=(12, 6))

plt.bar(
    latest_population["State"],
    latest_population["Population"] / 1_000_000
)

plt.title(
    f"Top 10 States by Projected Population ({latest_year})"
)

plt.xlabel("State")
plt.ylabel("Population (Millions)")
plt.xticks(rotation=45, ha="right")
plt.grid(axis="y")
plt.tight_layout()

plt.savefig(
    GRAPH_DIR / "top_10_state_population.png",
    dpi=300
)

plt.close()


# ==========================================
# GRAPH 3: STATE-WISE POPULATION GROWTH
# ==========================================

plt.figure(figsize=(12, 7))

top_states = latest_population["State"].tolist()

for state in top_states:

    state_data = states[
        states["State"] == state
    ]

    plt.plot(
        state_data["Year"],
        state_data["Population"] / 1_000_000,
        label=state
    )

plt.title("Population Growth of Top 10 States")
plt.xlabel("Year")
plt.ylabel("Population (Millions)")
plt.legend(bbox_to_anchor=(1.02, 1), loc="upper left")
plt.grid(True)
plt.tight_layout()

plt.savefig(
    GRAPH_DIR / "state_population_growth.png",
    dpi=300,
    bbox_inches="tight"
)

plt.close()

print("\nPopulation graphs generated successfully!")
print("Graph folder:", GRAPH_DIR)
