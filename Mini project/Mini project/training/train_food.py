import joblib
import numpy as np
import pandas as pd
from pathlib import Path

from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

BASE_DIR = Path(__file__).resolve().parent.parent
AGRI_DIR = BASE_DIR / "processed_data" / "agriculture"
TRAIN_FILE = AGRI_DIR / "agriculture_train.csv"
TEST_FILE = AGRI_DIR / "agriculture_test.csv"
MODEL_DIR = BASE_DIR / "models"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

TARGET = "Production"
# Exclude Yield (computed directly from Production / Area) to prevent target leakage
FEATURE_COLUMNS = [
    "State_Name",
    "District_Name",
    "Crop_Year",
    "Season",
    "Crop",
    "Area",
    "Production_Lag_1",
    "Production_Lag_2",
    "Area_Lag_1",
    "Yield_Lag_1",
    "Production_Rolling_Mean_3",
    "Years_Since_Last_Record",
    "Has_History",
]


def main():
    print("Loading agriculture train and test datasets...")
    train_df = pd.read_csv(TRAIN_FILE).dropna(subset=[TARGET]).replace([np.inf, -np.inf], np.nan)
    test_df = pd.read_csv(TEST_FILE).dropna(subset=[TARGET]).replace([np.inf, -np.inf], np.nan)

    X_train = train_df[FEATURE_COLUMNS]
    y_train = pd.to_numeric(train_df[TARGET], errors="coerce")
    X_test = test_df[FEATURE_COLUMNS]
    y_test = pd.to_numeric(test_df[TARGET], errors="coerce")

    numeric_features = X_train.select_dtypes(include=["number"]).columns.tolist()
    categorical_features = X_train.select_dtypes(exclude=["number"]).columns.tolist()

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "num",
                Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]),
                numeric_features,
            ),
            (
                "cat",
                Pipeline(
                    [
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        ("encoder", OneHotEncoder(handle_unknown="ignore", min_frequency=20)),
                    ]
                ),
                categorical_features,
            ),
        ]
    )

    models = {
        "Linear Regression": LinearRegression(),
        "Random Forest": RandomForestRegressor(
            n_estimators=80, max_depth=12, random_state=42, n_jobs=-1
        ),
        "Gradient Boosting": GradientBoostingRegressor(
            n_estimators=80, max_depth=5, random_state=42
        ),
    }

    results = []
    best_mae = float("inf")
    best_pipeline = None
    best_name = None

    for name, algo in models.items():
        print(f"Training {name}...")
        pipe = Pipeline([("preprocessor", preprocessor), ("model", algo)])
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)

        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        r2 = float(r2_score(y_test, preds))
        print(f"  {name} -> MAE={mae:.4f}, RMSE={rmse:.4f}, R2={r2:.4f}")

        results.append({"Model": name, "MAE": mae, "RMSE": rmse, "R2": r2})
        if mae < best_mae:
            best_mae = mae
            best_pipeline = pipe
            best_name = name

    best_metrics = next(r for r in results if r["Model"] == best_name)
    model_path = MODEL_DIR / "food_model.pkl"
    joblib.dump(
        {
            "model": best_pipeline,
            "model_name": best_name,
            "target": TARGET,
            "features": FEATURE_COLUMNS,
            "metrics": best_metrics,
            "all_results": results,
        },
        model_path,
    )

    results_df = pd.DataFrame(results)
    results_df.to_csv(MODEL_DIR / "food_model_results.csv", index=False)
    print(f"\nBest Food model: {best_name} saved to {model_path}")


if __name__ == "__main__":
    main()

