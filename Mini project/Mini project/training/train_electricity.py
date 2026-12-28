
import pandas as pd
import numpy as np
import joblib

from pathlib import Path

from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer

from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor

from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


# ==========================================
# PATH CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

DATA_FILE = BASE_DIR / "processed_data" / "electricity_processed.csv"
MODEL_DIR = BASE_DIR / "models"

MODEL_DIR.mkdir(parents=True, exist_ok=True)


# ==========================================
# LOAD DATASET
# ==========================================

print("Loading electricity dataset...")

df = pd.read_csv(DATA_FILE)

print("Dataset shape:", df.shape)
print("Available columns:")
print(df.columns.tolist())


# ==========================================
# IDENTIFY TARGET COLUMN
# ==========================================

# Select total electricity generation in GWh.
target_candidates = [
    col for col in df.columns
    if "electricity generation" in col.lower()
    and "gwh" in col.lower()
    and "total" in col.lower()
]

if len(target_candidates) != 1:
    print("\nCould not identify exactly one target column.")
    print("Possible electricity generation columns:")

    for col in df.columns:
        if "electricity generation" in col.lower():
            print(col)

    raise ValueError(
        "\nPlease check the printed columns and set TARGET "
        "to the exact total generation column."
    )

TARGET = target_candidates[0]

print("\nSelected prediction target:", TARGET)


# ==========================================
# CLEAN DATA
# ==========================================

df = df.copy()

df = df.replace([np.inf, -np.inf], np.nan)
df = df.drop_duplicates()

df[TARGET] = pd.to_numeric(df[TARGET], errors="coerce")

df = df.dropna(subset=[TARGET])

# Ensure year is numeric
if "Year" not in df.columns:
    raise ValueError("Year column is missing from the dataset.")

df["Year"] = pd.to_numeric(df["Year"], errors="coerce")
df = df.dropna(subset=["Year"])

df["Year"] = df["Year"].astype(int)

# Sort chronologically
df = df.sort_values("Year").reset_index(drop=True)

print("\nCleaned dataset shape:", df.shape)
print("Available years:", sorted(df["Year"].unique()))


# ==========================================
# SELECT FEATURES
# ==========================================

# Remove target and other generation/emission columns
# to avoid using closely related output variables as inputs.

exclude_columns = [
    TARGET,
    "Country code",
    "State code"
]

for col in df.columns:

    col_lower = col.lower()

    if col == TARGET:
        continue

    if "electricity generation" in col_lower:
        exclude_columns.append(col)

    if "power sector emissions" in col_lower:
        exclude_columns.append(col)

# Remove duplicates from exclusion list
exclude_columns = list(set(exclude_columns))

X = df.drop(columns=exclude_columns, errors="ignore")
y = df[TARGET]

# Do not use the exact date as a categorical feature.
X = X.drop(columns=["Date"], errors="ignore")

# Keep only columns containing at least one value
X = X.dropna(axis=1, how="all")

print("\nSelected features:")
print(X.columns.tolist())

if X.empty:
    raise ValueError("No usable input features were found.")


# ==========================================
# NUMERICAL AND CATEGORICAL FEATURES
# ==========================================

numeric_features = X.select_dtypes(
    include=["number"]
).columns.tolist()

categorical_features = X.select_dtypes(
    exclude=["number"]
).columns.tolist()

print("\nNumerical features:")
print(numeric_features)

print("\nCategorical features:")
print(categorical_features)


# ==========================================
# PREPROCESSING
# ==========================================

numeric_pipeline = Pipeline(steps=[
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler())
])

categorical_pipeline = Pipeline(steps=[
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore"))
])

preprocessor = ColumnTransformer(
    transformers=[
        ("num", numeric_pipeline, numeric_features),
        ("cat", categorical_pipeline, categorical_features)
    ],
    remainder="drop"
)


# ==========================================
# CHRONOLOGICAL TRAIN-TEST SPLIT
# ==========================================

years = sorted(df["Year"].unique())

if len(years) < 2:
    raise ValueError("At least two different years are required.")

test_year = years[-1]

train_mask = df["Year"] < test_year
test_mask = df["Year"] == test_year

X_train = X.loc[train_mask]
X_test = X.loc[test_mask]

y_train = y.loc[train_mask]
y_test = y.loc[test_mask]

print("\nTraining years:", years[:-1])
print("Testing year:", test_year)

print("Training records:", len(X_train))
print("Testing records:", len(X_test))

if len(X_train) < 5 or len(X_test) < 2:
    raise ValueError("Not enough records for reliable training and testing.")


# ==========================================
# TRAIN MODELS
# ==========================================

models = {
    "Linear Regression": LinearRegression(),

    "Random Forest": RandomForestRegressor(
        n_estimators=200,
        max_depth=8,
        random_state=42,
        n_jobs=-1
    )
}

results = []
trained_models = {}

for model_name, algorithm in models.items():

    print("\nTraining:", model_name)

    pipeline = Pipeline(steps=[
        ("preprocessor", preprocessor),
        ("model", algorithm)
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)

    mae = mean_absolute_error(y_test, predictions)

    rmse = np.sqrt(
        mean_squared_error(y_test, predictions)
    )

    r2 = r2_score(y_test, predictions)

    print("MAE:", round(mae, 4))
    print("RMSE:", round(rmse, 4))
    print("R2 Score:", round(r2, 4))

    results.append({
        "Model": model_name,
        "MAE": mae,
        "RMSE": rmse,
        "R2": r2
    })

    trained_models[model_name] = pipeline


# ==========================================
# COMPARE MODELS
# ==========================================

results_df = pd.DataFrame(results)

print("\nMODEL COMPARISON")
print(results_df.to_string(index=False))

# Choose model with lowest MAE
best_model_name = results_df.loc[
    results_df["MAE"].idxmin(), "Model"
]

best_model = trained_models[best_model_name]

print("\nBest model:", best_model_name)


# ==========================================
# SAVE MODEL
# ==========================================

model_data = {
    "model": best_model,
    "model_name": best_model_name,
    "target": TARGET,
    "features": X.columns.tolist(),
    "test_year": int(test_year),
    "metrics": results_df.to_dict(orient="records")
}

model_path = MODEL_DIR / "electricity_model.pkl"

joblib.dump(model_data, model_path)

# Save model comparison
results_path = MODEL_DIR / "electricity_model_results.csv"

results_df.to_csv(results_path, index=False)


# ==========================================
# FINAL OUTPUT
# ==========================================

print("\n===================================")
print("ELECTRICITY MODEL TRAINING COMPLETED")
print("===================================")

print("Best model:", best_model_name)
print("Target:", TARGET)
print("Testing year:", test_year)

print("Saved model:", model_path)
print("Saved results:", results_path)
