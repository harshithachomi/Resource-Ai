
import pandas as pd
import numpy as np
from pathlib import Path

# ==========================================
# PATH CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = BASE_DIR / "datasets" / "State_Name,District_Name,Crop_Year.csv"
OUTPUT_DIR = BASE_DIR / "processed_data" / "agriculture"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


# ==========================================
# LOAD DATASET
# ==========================================

print("\nLoading Indian Agriculture Dataset...")

df = pd.read_csv(INPUT_FILE)

original_count = len(df)

print("Original records:", original_count)
print("Original columns:", df.columns.tolist())


# ==========================================
# VALIDATE REQUIRED COLUMNS
# ==========================================

required_columns = [
    "State_Name",
    "District_Name",
    "Crop_Year",
    "Season",
    "Crop",
    "Area",
    "Production"
]

missing_columns = [
    col for col in required_columns if col not in df.columns
]

if missing_columns:
    raise ValueError(f"Missing columns: {missing_columns}")

df = df[required_columns].copy()


# ==========================================
# CLEAN TEXT COLUMNS
# ==========================================

text_columns = [
    "State_Name",
    "District_Name",
    "Season",
    "Crop"
]

for col in text_columns:
    df[col] = df[col].astype("string").str.strip()

    df[col] = df[col].replace("", pd.NA)


# ==========================================
# CONVERT NUMERIC COLUMNS
# ==========================================

numeric_columns = [
    "Crop_Year",
    "Area",
    "Production"
]

for col in numeric_columns:
    df[col] = pd.to_numeric(df[col], errors="coerce")


# ==========================================
# REMOVE INVALID RECORDS
# ==========================================

before_cleaning = len(df)

df = df.dropna(
    subset=[
        "State_Name",
        "District_Name",
        "Crop_Year",
        "Season",
        "Crop",
        "Area",
        "Production"
    ]
)

# Remove invalid negative values.
# Zero production is retained because it can be valid.

df = df[
    (df["Area"] > 0) &
    (df["Production"] >= 0) &
    (df["Crop_Year"] > 0)
].copy()

missing_removed = before_cleaning - len(df)


# ==========================================
# REMOVE DUPLICATES
# ==========================================

duplicate_count = df.duplicated().sum()

df = df.drop_duplicates()

# One record per district, crop, season and year
key_columns = [
    "State_Name",
    "District_Name",
    "Crop_Year",
    "Season",
    "Crop"
]

key_duplicates = df.duplicated(
    subset=key_columns
).sum()

if key_duplicates > 0:
    raise ValueError(
        "Multiple records found for the same "
        "district, crop, season and year. "
        "Inspect these records before aggregating."
    )


# ==========================================
# SORT DATA
# ==========================================

df = df.sort_values(
    by=[
        "State_Name",
        "District_Name",
        "Crop",
        "Season",
        "Crop_Year"
    ]
).reset_index(drop=True)


# ==========================================
# FEATURE ENGINEERING
# ==========================================

print("\nCreating agriculture features...")

# Crop yield = Production / Area
# Used for historical observations and analysis.

df["Yield"] = df["Production"] / df["Area"]

group_columns = [
    "State_Name",
    "District_Name",
    "Crop",
    "Season"
]

grouped = df.groupby(
    group_columns,
    sort=False
)

# Previous recorded production
df["Production_Lag_1"] = grouped["Production"].shift(1)

# Production from two previous recorded observations
df["Production_Lag_2"] = grouped["Production"].shift(2)

# Previous recorded cultivated area
df["Area_Lag_1"] = grouped["Area"].shift(1)

# Previous recorded crop yield
df["Yield_Lag_1"] = grouped["Yield"].shift(1)

# Average of previous three recorded production values
df["Production_Rolling_Mean_3"] = (
    grouped["Production"]
    .transform(
        lambda x: x.shift(1).rolling(
            window=3,
            min_periods=1
        ).mean()
    )
)

# Difference between consecutive recorded crop years
df["Years_Since_Last_Record"] = (
    grouped["Crop_Year"].diff()
)

# Keep only records having at least one previous observation
df["Has_History"] = df["Production_Lag_1"].notna()


# ==========================================
# SAVE CLEANED DATA
# ==========================================

cleaned_file = OUTPUT_DIR / "cleaned_agriculture_data.csv"

df.to_csv(cleaned_file, index=False)


# ==========================================
# PREPARE MODEL DATA
# ==========================================

feature_columns = [
    "State_Name",
    "District_Name",
    "Crop",
    "Season",
    "Crop_Year",
    "Area",
    "Production_Lag_1",
    "Production_Lag_2",
    "Area_Lag_1",
    "Yield_Lag_1",
    "Production_Rolling_Mean_3",
    "Years_Since_Last_Record"
]

target_column = "Production"

model_df = df.dropna(
    subset=[
        "Production_Lag_1",
        "Years_Since_Last_Record"
    ]
).copy()

model_df = model_df.replace(
    [np.inf, -np.inf],
    np.nan
)

model_df = model_df.dropna(
    subset=feature_columns + [target_column]
)

# Sort chronologically before splitting
model_df = model_df.sort_values(
    "Crop_Year"
).reset_index(drop=True)


# ==========================================
# CHRONOLOGICAL TRAIN-TEST SPLIT
# ==========================================

# Use the earliest 80% of years for training
# and the latest 20% for testing.

years = sorted(model_df["Crop_Year"].unique())

if len(years) < 2:
    raise ValueError(
        "Not enough distinct years for train-test split."
    )

split_index = int(len(years) * 0.8)

split_index = min(
    max(split_index, 1),
    len(years) - 1
)

split_year = years[split_index]

train_df = model_df[
    model_df["Crop_Year"] < split_year
].copy()

test_df = model_df[
    model_df["Crop_Year"] >= split_year
].copy()


# ==========================================
# SAVE MODEL DATASETS
# ==========================================

model_df.to_csv(
    OUTPUT_DIR / "agriculture_features.csv",
    index=False
)

train_df.to_csv(
    OUTPUT_DIR / "agriculture_train.csv",
    index=False
)

test_df.to_csv(
    OUTPUT_DIR / "agriculture_test.csv",
    index=False
)


# ==========================================
# PREPROCESSING REPORT
# ==========================================

print("\n========== AGRICULTURE PREPROCESSING REPORT ==========")

print("Original records:", original_count)

print("Missing/invalid records removed:", missing_removed)

print("Exact duplicates removed:", duplicate_count)

print("Cleaned records:", len(df))

print("Model-ready records:", len(model_df))

print("Number of states:", df["State_Name"].nunique())

print("Number of districts:", df["District_Name"].nunique())

print("Number of crops:", df["Crop"].nunique())

print("Number of seasons:", df["Season"].nunique())

print("Available years:", df["Crop_Year"].min(), "-", df["Crop_Year"].max())

print("\nTraining records:", len(train_df))

print("Testing records:", len(test_df))

print("Training years:", train_df["Crop_Year"].min(), "-", train_df["Crop_Year"].max())

print("Testing years:", test_df["Crop_Year"].min(), "-", test_df["Crop_Year"].max())

print("\nPrediction target:", target_column)

print("\nGenerated files:")

print("1. cleaned_agriculture_data.csv")
print("2. agriculture_features.csv")
print("3. agriculture_train.csv")
print("4. agriculture_test.csv")

print("\nAgriculture preprocessing completed successfully!")
