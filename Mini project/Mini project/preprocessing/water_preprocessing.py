
import pandas as pd
import numpy as np
from pathlib import Path

# ==========================================
# 1. PROJECT PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = (
    BASE_DIR / "datasets" 
    / "INDIAN RESERVERVOIR WATER STORAGE DATASET.csv"
)

OUTPUT_DIR = BASE_DIR / "processed_data"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ==========================================
# 2. LOAD DATASET
# ==========================================

print("\nLoading Indian Reservoir Dataset...")

df = pd.read_csv(
    INPUT_FILE,
    na_values=["NA", "N/A", "", "null", "None"]
)

df.columns = df.columns.str.strip()

print("Original records:", len(df))
print("Original columns:", df.columns.tolist())

# ==========================================
# 3. DATA CLEANING
# ==========================================

# Convert date
df["Date"] = pd.to_datetime(df["Date"], errors="coerce")

# Convert numerical columns
numeric_columns = [
    "Lat",
    "Long",
    "Year",
    "Month",
    "Full_reservoir_level",
    "Live_capacity_FRL",
    "Storage",
    "Level"
]

for col in numeric_columns:
    df[col] = pd.to_numeric(df[col], errors="coerce")

# Remove records without essential identifiers
df.dropna(
    subset=["Reservoir_name", "Basin", "Date"],
    inplace=True
)

# Clean text columns
for col in ["Reservoir_name", "Basin"]:
    df[col] = df[col].astype(str).str.strip()

# Remove duplicate reservoir-date records
before = len(df)

df.drop_duplicates(
    subset=["Reservoir_name", "Date"],
    keep="last",
    inplace=True
)

print("Duplicates removed:", before - len(df))

# Sort observations chronologically
df.sort_values(
    ["Reservoir_name", "Date"],
    inplace=True
)

df.reset_index(drop=True, inplace=True)

# ==========================================
# 4. HANDLE MISSING TARGET VALUES
# ==========================================

print("\nMissing values before cleaning:")

print(df[["Storage", "Level"]].isnull().sum())

# Storage is our primary prediction target.
# Do not replace missing storage with zero.

df.dropna(subset=["Storage"], inplace=True)

# Remove invalid storage values
df = df[
    (df["Storage"] >= 0) &
    (df["Live_capacity_FRL"] > 0)
].copy()

# ==========================================
# 5. DATE FEATURE ENGINEERING
# ==========================================

df["Year"] = df["Date"].dt.year
df["Month"] = df["Date"].dt.month
df["Day"] = df["Date"].dt.day
df["DayOfYear"] = df["Date"].dt.dayofyear

# ==========================================
# 6. HISTORICAL STORAGE FEATURES
# ==========================================

grouped = df.groupby("Reservoir_name", sort=False)

# Previous observation's storage
df["Storage_Lag_1"] = grouped["Storage"].shift(1)

# Storage from two previous observations
df["Storage_Lag_2"] = grouped["Storage"].shift(2)

# Average of previous three observations
df["Storage_Rolling_Mean_3"] = (
    grouped["Storage"]
    .transform(
        lambda x: x.shift(1).rolling(
            window=3,
            min_periods=2
        ).mean()
    )
)

# Difference between observation dates
df["Days_Since_Last_Observation"] = (
    grouped["Date"].diff().dt.days
)

# Previous storage as a percentage of reservoir capacity
df["Previous_Storage_Percentage"] = (
    df["Storage_Lag_1"] /
    df["Live_capacity_FRL"]
) * 100

# ==========================================
# 7. SELECT MODEL FEATURES
# ==========================================

feature_columns = [
    "Reservoir_name",
    "Basin",
    "Lat",
    "Long",
    "Year",
    "Month",
    "Day",
    "DayOfYear",
    "Full_reservoir_level",
    "Live_capacity_FRL",
    "Storage_Lag_1",
    "Storage_Lag_2",
    "Storage_Rolling_Mean_3",
    "Days_Since_Last_Observation",
    "Previous_Storage_Percentage"
]

target_column = "Storage"

# Remove records without sufficient history
model_df = df.dropna(
    subset=[
        "Storage_Lag_1",
        "Days_Since_Last_Observation"
    ]
).copy()

# Replace infinite values
model_df.replace(
    [np.inf, -np.inf],
    np.nan,
    inplace=True
)

model_df.dropna(
    subset=feature_columns + [target_column],
    inplace=True
)

# ==========================================
# 8. CHRONOLOGICAL TRAIN-TEST SPLIT
# ==========================================

model_df.sort_values("Date", inplace=True)

unique_dates = np.sort(model_df["Date"].unique())

if len(unique_dates) < 2:
    raise ValueError(
        "Not enough unique dates for chronological splitting."
    )

split_index = int(len(unique_dates) * 0.80)
split_index = min(max(split_index, 1), len(unique_dates) - 1)

split_date = unique_dates[split_index]

train_df = model_df[
    model_df["Date"] < split_date
].copy()

test_df = model_df[
    model_df["Date"] >= split_date
].copy()

# ==========================================
# 9. SAVE PROCESSED DATASETS
# ==========================================

# Save cleaned reservoir data
df.to_csv(
    OUTPUT_DIR / "cleaned_water_data.csv",
    index=False
)

# Save complete feature dataset
model_df[
    ["Date"] + feature_columns + [target_column]
].to_csv(
    OUTPUT_DIR / "water_features.csv",
    index=False
)

# Save training data
train_df[
    ["Date"] + feature_columns + [target_column]
].to_csv(
    OUTPUT_DIR / "water_train.csv",
    index=False
)

# Save testing data
test_df[
    ["Date"] + feature_columns + [target_column]
].to_csv(
    OUTPUT_DIR / "water_test.csv",
    index=False
)

# ==========================================
# 10. DISPLAY PREPROCESSING REPORT
# ==========================================

print("\n========== WATER DATA PREPROCESSING REPORT ==========")

print("Original records:", len(df) + (before - len(df)))
print("Cleaned records:", len(df))
print("Model-ready records:", len(model_df))

print("Number of reservoirs:", df["Reservoir_name"].nunique())
print("Number of river basins:", df["Basin"].nunique())

print("\nTraining records:", len(train_df))
print("Testing records:", len(test_df))

print("Training begins:", train_df["Date"].min())
print("Training ends:", train_df["Date"].max())

print("Testing begins:", test_df["Date"].min())
print("Testing ends:", test_df["Date"].max())

print("\nPrediction target:", target_column)

print("\nGenerated files:")
print("1. cleaned_water_data.csv")
print("2. water_features.csv")
print("3. water_train.csv")
print("4. water_test.csv")

print("\nPreprocessing completed successfully!")
