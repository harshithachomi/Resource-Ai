# ResourceTwin System Architecture

## 1. High-Level Stack
- **Frontend:** React 18 + Vite 6 + Recharts + Lucide Icons (`frontend/`)
- **Backend:** Python Flask + Flask-SQLAlchemy + Flask-JWT-Extended + Flask-CORS (`backend/`)
- **Database:** MySQL `resourcetwin_db` (18 tables: 10 core + 7 intelligence upgrade + `crop_recommendations`)
- **ML & Analytics:** Scikit-learn + Joblib (`water_model.pkl`, `electricity_model.pkl`, `food_model.pkl`), NetworkX, ReportLab

## 2. Role-Based Access Flow
1. Users authenticate at `/login` (`Admin`, `Analyst`, `Farmer`, `Citizen`) via `POST /api/auth/login`.
2. JWT access tokens are stored in `sessionStorage` and attached via Axios interceptors (`frontend/src/services/api.js`).
3. Redirects:
   - `admin` → `/admin` (Overview Dashboard)
   - `analyst` → `/analyst` (Overview Dashboard)
   - `farmer` → `/farmer` (Dedicated 10-item Farmer Workspace)
   - `citizen` → `/citizen` (Overview Dashboard)
4. Non-farmer roles visiting `/farmer` keep the main ResourceTwin sidebar and view the **Farmer Overview Dashboard**.

## 3. ML Models & Targets
- **Water (`water_model.pkl`):** Random Forest Regressor predicting Reservoir `Storage` (BCM).
- **Electricity (`electricity_model.pkl`):** Random Forest Regressor predicting `Total Generation` (GWh), kept strictly separate from estimated demand.
- **Food (`food_model.pkl`):** Random Forest Regressor predicting Crop `Production` (Tonnes), also powering Smart Crop Advisor, Crop Production Prediction, and Crop Comparison in the Farmer Workspace.

## 4. Visual Identity System
- **Global Dark Mode:** `#061522` background, `#0B1B2A` sidebar, `#0D2030` cards, `#10283A` secondary surfaces, `#1C3A4D` borders.
- **Water:** Blue (`#168DE0`, `#39B8FF`, `#082D50`)
- **Electricity:** Orange/Yellow (`#F5A623`, `#FFC247`, `#39270B`)
- **Food:** Green (`#19B86B`, `#42D98A`, `#123B29`)
- **Cost:** Purple (`#8B5CF6`, `#A78BFA`)
- **Danger Thresholds:** Dynamic red dashed `DANGER THRESHOLD` reference lines (`below` / `above`) backed by `resource_thresholds`.
