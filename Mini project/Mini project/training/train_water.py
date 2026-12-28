
import pandas as pd
import numpy as np
import joblib

from pathlib import Path

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


# ==========================================
# PATH CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

# Change this filename to your actual processed water CSV
DATA_FILE = BASE_DIR / "processed_data" / "cleaned_water_data.csv"

MODEL_DIR = BASE_DIR / "models"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

TARGET = "Storage"


# ==========================================
# LOAD DATA
# ==========================================

print("Loading water dataset...")

df = pd.read_csv(DATA_FILE)

print("Dataset shape:", df.shape)
print("Columns:", df.columns.tolist())


# ==========================================
# DATA CLEANING
# ==========================================

df = df.drop_duplicates()

if TARGET not in df.columns:
    raise ValueError(
        f"Target '{TARGET}' not found. Available columns: {df.columns.tolist()}"
    )

df[TARGET] = pd.to_numeric(df[TARGET], errors="coerce")
df = df.dropna(subset=[TARGET])

# Remove infinite values
df = df.replace([np.inf, -np.inf], np.nan)

if len(df) < 10:
    raise ValueError("Not enough valid water records for training and testing.")


# ==========================================
# PREPARE FEATURES
# ==========================================

# Exclude target and columns that directly reveal
# the target or are identifiers.
exclude_columns = [
    TARGET,
    "Storage",
    "Storage %",
    "USABLE STORAGE",
]

feature_columns = [
    col for col in df.columns
    if col not in exclude_columns
]

# Remove columns that are completely empty
feature_columns = [
    col for col in feature_columns
    if not df[col].isna().all()
]

X = df[feature_columns].copy()
y = df[TARGET].copy()

# Identify numerical and categorical features
numeric_features = X.select_dtypes(
    include=["number"]
).columns.tolist()

categorical_features = X.select_dtypes(
    exclude=["number"]
).columns.tolist()

print("\nNumerical features:", numeric_features)
print("Categorical features:", categorical_features)


# ==========================================
# PREPROCESSING PIPELINE
# ==========================================

numeric_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler())
])

categorical_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore"))
])

preprocessor = ColumnTransformer([
    ("numeric", numeric_pipeline, numeric_features),
    ("categorical", categorical_pipeline, categorical_features)
])


# ==========================================
# TRAIN TEST SPLIT
# ==========================================

# Sort chronologically when a date/year column exists
date_column = next(
    (c for c in ["Date", "date", "Year", "year"] if c in df.columns),
    None
)

if date_column:
    df["_sort_date"] = pd.to_datetime(
        df[date_column], errors="coerce"
    )
    df = df.sort_values("_sort_date").drop(columns="_sort_date")
    X = df[feature_columns]
    y = df[TARGET]

split_index = int(len(df) * 0.8)

if split_index < 2 or len(df) - split_index < 2:
    raise ValueError("Insufficient records for an 80/20 train-test split.")

X_train = X.iloc[:split_index]
X_test = X.iloc[split_index:]

y_train = y.iloc[:split_index]
y_test = y.iloc[split_index:]

print("\nTraining records:", len(X_train))
print("Testing records:", len(X_test))


# ==========================================
# TRAIN AND COMPARE MODELS
# ==========================================

models = {
    "Linear Regression": LinearRegression(),

    "Random Forest": RandomForestRegressor(
        n_estimators=200,
        max_depth=12,
        min_samples_split=2,
        random_state=42,
        n_jobs=-1
    )
}

results = {}
best_rmse = float("inf")
best_model = None
best_name = None

for name, algorithm in models.items():

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("model", algorithm)
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)

    mae = mean_absolute_error(y_test, predictions)
    rmse = np.sqrt(mean_squared_error(y_test, predictions))
    r2 = r2_score(y_test, predictions) if len(y_test) >= 2 else np.nan

    results[name] = {
        "MAE": mae,
        "RMSE": rmse,
        "R2": r2
    }

    print(f"\n{name}")
    print("MAE:", round(mae, 4))
    print("RMSE:", round(rmse, 4))
    print("R2:", round(r2, 4) if np.isfinite(r2) else "Not available")

    if rmse < best_rmse:
        best_rmse = rmse
        best_model = pipeline
        best_name = name


# ==========================================
# SAVE BEST MODEL
# ==========================================

model_path = MODEL_DIR / "water_model.pkl"

joblib.dump({
    "model": best_model,
    "model_name": best_name,
    "target": TARGET,
    "features": feature_columns,
    "metrics": results[best_name]
}, model_path)

# Save comparison report
pd.DataFrame(results).T.to_csv(
    MODEL_DIR / "water_model_results.csv"
)

print("\n================================")
print("WATER MODEL TRAINING COMPLETED")
print("Best model:", best_name)
print("Saved:", model_path)
print("================================")
