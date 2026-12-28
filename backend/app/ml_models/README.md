# ResourceTwin Trained ML Model Integration Directory

Place your three trained Scikit-learn model files (`.pkl` or `.joblib`) here, or point `WATER_MODEL_PATH`, `ELECTRICITY_MODEL_PATH`, and `FOOD_MODEL_PATH` in `backend/.env` to their exact locations.

## Supported Formats

Each model file can be either:
1. A Scikit-learn `Pipeline` / Estimator (with `.predict()` and optionally `.feature_names_in_`), OR
2. A bundle dictionary:
   ```python
   {
       "model": trained_estimator,
       "preprocessor": fitted_transformer_or_None,
       "feature_columns": ["col1", "col2", ...],
       "metrics": {"mae": 1.24, "rmse": 1.85, "r2": 0.92}
   }
   ```

Until the trained model files are placed here, the API endpoints will explicitly report `model_ready: false` and `model_source: "model_placeholder"`, showing only real historical database records without fabricating predictions.
