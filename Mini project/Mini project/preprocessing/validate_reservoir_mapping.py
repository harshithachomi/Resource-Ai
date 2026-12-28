
import pandas as pd
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

FILE = BASE_DIR / "processed_data" / "water_with_states.csv"

df = pd.read_csv(FILE)

print("=" * 50)
print("RESERVOIR MAPPING VALIDATION")
print("=" * 50)

print("\nDataset shape:", df.shape)

print("\nUnique reservoirs:", df["Reservoir_name"].nunique())

print("\nSuccessfully mapped reservoirs:",
      df.groupby("Reservoir_name")["State"].first().notna().sum())

print("\nUnmapped reservoirs:")
unmapped = df[df["State"].isna()]["Reservoir_name"].unique()
print(unmapped.tolist())

print("\nReservoir count by state:")
print(
    df.groupby("State")["Reservoir_name"]
    .nunique()
    .sort_values(ascending=False)
    .to_string()
)

print("\nStorage statistics:")
print(df["Storage"].describe())

print("\nLive capacity statistics:")
print(df["Live_capacity_FRL"].describe())

print("\nSample records:")
print(
    df[
        [
            "Reservoir_name",
            "State",
            "Date",
            "Storage",
            "Live_capacity_FRL"
        ]
    ].head(15).to_string(index=False)
)

print("\nStorage and capacity data types:")
print(df[["Storage", "Live_capacity_FRL"]].dtypes)
