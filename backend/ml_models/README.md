# ResourceTwin Trained ML Models Directory

Place your three trained Scikit-learn model files here (or configure custom paths in `backend/.env`):
- `water_model.pkl`
- `electricity_model.pkl`
- `food_model.pkl`

Do not retrain or modify your existing models unnecessarily — `water_service.py`, `electricity_service.py`, and `food_service.py` will load them directly when present and clearly show a placeholder status until supplied.
