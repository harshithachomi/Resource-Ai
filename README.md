# 🌐 ResourceTwin – AI-Powered Predictive Resource Management System

**ResourceTwin** is a full-stack, enterprise-grade **Resource Intelligence Platform** for monitoring, forecasting, and managing **Water**, **Electricity**, **Food Production**, **Estimated Resource Costs**, and **Farmer Crop Intelligence** across India.

Built with **React.js + Vite**, **Python Flask**, **MySQL (`resourcetwin_db`)**, **Scikit-learn & Joblib**, **NetworkX**, **Recharts**, and **ReportLab**.

---

## ✨ Key Features

### 1. 🖥️ Resource Intelligence Dashboard (Overview)
- **Hero Header:** *Resource Intelligence Dashboard — Monitor, Predict, Manage for a Sustainable Tomorrow* with live telemetry clock, dataset sync status, and manual **Refresh Telemetry** control.
- **4 Multicolour KPI Cards with Sparklines:**
  - 💧 **Water Resources (Blue):** Live storage %, latest BCM, next ML forecast, and trend sparkline.
  - ⚡ **Electricity Supply (Orange/Yellow):** State grid generation (GWh), ML forecast, and trend sparkline.
  - 🌾 **Food Production (Green):** Agricultural output (Tonnes), baseline comparison %, and trend sparkline.
  - 💰 **Resource Cost (Purple):** Total estimated expenditure (`INR`) and monthly change from `/api/cost/analytics`.
- **Full-Width Resource Trends:** Large interactive line chart (`All`, `Water`, `Electricity`, `Food`) with `6 Months`, `1 Year`, and `All Time` filters, solid historical lines, dashed ML forecast lines, and dynamic red dashed **`DANGER THRESHOLD`** lines.
- **Balanced 2-Per-Row Analytics:**
  - **Resource Distribution (Donut)** & **Sustainability Score** (circular SVG progress index).
  - **Recent Resource Alerts** (color-coded by resource) & **AI & Anomaly Insights** (Z-score anomaly feed).
  - **Key Resource Insights** (Water Trend, Electricity Outlook, Crop Forecast).

### 2. 🎨 Resource-Specific Intelligence Pages
- **💧 Water Resource Intelligence (`/water` — Blue Theme `#168DE0` / `#39B8FF`):** Reservoir storage forecasting, regional water demand comparison, danger threshold evaluation, model metrics, and recent predictions.
- **⚡ Electricity Resource Intelligence (`/electricity` — Orange/Yellow Theme `#F5A623` / `#FFC247`):** State-level electricity generation (GWh) forecasting, estimated demand vs generation comparison, model metrics, and recent predictions.
- **🌾 Agricultural Resource Intelligence (`/food` — Green Theme `#19B86B` / `#42D98A`):** Crop production forecasting (Tonnes) across states and seasons, variation vs baseline, model metrics, and recent predictions.

### 3. 🧑‍🌾 Farmer Dashboard & Agricultural Intelligence (`/farmer`)
- **Dedicated Farmer Workspace:** Deep forest green & dark navy theme (`#071A14` / `#081521` / `#10B981`).
- **Role-Aware Sidebar:**
  - **Farmer login:** Displays the dedicated 10-item Farmer sidebar (`Farmer Overview`, `Smart Crop Advisor`, `Crop Production Prediction`, `Smart Irrigation Advisor`, `Crop Profitability Calculator`, `Crop Comparison`, `Agricultural Alerts`, `Resource Availability`, `Farmer Reports`, `Farmer Settings`).
  - **Admin / Analyst / Citizen login:** Preserves the main ResourceTwin sidebar and displays the **Farmer Overview Dashboard**.
- **Farmer Overview Intelligence:** Filterable by **State**, **District**, **Season**, **Year**, and **Crop Category**, with 6 summary cards, ranked **Best Crops to Grow Now**, historical vs predicted charts, previous-year crop trends, proxy demand intelligence, smart irrigation insights, and opportunity insights.

### 4. 🤖 Machine Learning Models
All three models are trained Scikit-learn Pipelines loaded via Joblib and persisted with prediction history in MySQL:

| Resource | Model File | Algorithm | Prediction Target | Unit | Metrics (Test Split) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 💧 **Water** | `water_model.pkl` | Random Forest | Reservoir `Storage` | BCM | MAE `0.0241` · RMSE `0.0808` · R² `0.9799` |
| ⚡ **Electricity** | `electricity_model.pkl` | Random Forest | `Total Generation` | GWh | MAE `4,403.64` · RMSE `7,926.82` · R² `0.9824` |
| 🌾 **Food** | `food_model.pkl` | Random Forest | Crop `Production` | Tonnes | MAE `303,164.62` · RMSE `8,102,316.48` · R² `0.8618` |

### 5. 📊 Analytics, Cost Prediction, Live Data & Operations
- **Resource Analytics (`/analytics`):** Integrated **NetworkX** interactive Resource Dependency Graph & cascading shock simulator, plus cross-resource weather/population/demand charts.
- **Resource Cost Prediction (`/cost-prediction`):** Tariff-based Water, Electricity, and Food production cost calculator with dynamic region/year filters and PDF cost report export *(not a billing/payment gateway)*.
- **Live Data Monitoring (`/live-data`):** Official source catalog, interactive 37-state India Resource Map, and Z-score statistical anomaly scanner.
- **Operations:** **Shortage Detection (`/alerts`)**, **Smart Allocation (`/allocation`)**, **Scenario Simulation (`/simulation`)**, **Reports (`/reports`)**, **Notifications (`/notifications`)**, **Settings (`/settings`)**, and **Floating AI Assistant**.

---

## 📁 Project Structure

```text
Resource ai/
├── .env.example                           # Environment variables template (copy to backend/.env)
├── .gitignore                             # Git ignore rules for venv, node_modules, .env, dist
├── ARCHITECTURE.md                        # System architecture, RBAC & ML pipeline overview
├── README.md                              # Project documentation & setup guide
├── start_resourcetwin.ps1                 # One-click PowerShell launcher for backend + frontend
├── frontend/                              # React 18 + Vite 6 application (Dark & Light themes)
│   ├── src/
│   │   ├── components/                    # BrandLogo, DangerChartDecorations, FloatingAIAssistant, etc.
│   │   ├── context/                       # AuthContext & ThemeContext (default dark mode)
│   │   ├── layouts/AppLayout.jsx          # Main sidebar + Farmer-only workspace sidebar + topbar
│   │   ├── pages/                         # Dashboard, Water, Electricity, Food, Farmer, Analytics,
│   │   │                                  # Cost, Alerts, Allocation, Simulation, LiveData, Reports,
│   │   │                                  # Notifications, Settings, Login, Citizen pages
│   │   ├── services/api.js                # Axios client + JWT interceptor
│   │   └── styles/theme.css               # Global dark-navy palette & resource themes
│   └── package.json
├── backend/                               # Python Flask REST API & ML services
│   ├── app/
│   │   ├── config/settings.py
│   │   ├── models/db_models.py            # 18 SQLAlchemy ORM models (resourcetwin_db)
│   │   ├── routes/                        # Modular Flask Blueprints (incl. farmer_routes.py)
│   │   ├── services/                      # Water, Electricity, Food, Farmer, Cost, LiveData, AI, etc.
│   │   └── utils/                         # JWT RBAC, thresholds, activity logging
│   ├── reports/                           # Generated PDF & CSV exports
│   ├── tests/test_upgrade_suite.py        # End-to-end backend & ML verification suite
│   └── run.py
└── Mini project/Mini project/             # Datasets, processed CSVs & trained .pkl models
```

---

## 🗄️ Database Schema (`resourcetwin_db` — 18 Tables)

- **Core (10):** `users`, `datasets`, `predictions`, `model_metrics`, `shortage_alerts`, `resource_dependencies`, `allocation_plans`, `simulation_results`, `reports`, `activity_logs`
- **Intelligence & Farmer (8):** `resource_thresholds`, `resource_tariffs`, `resource_cost_estimates`, `dataset_sources`, `dataset_update_logs`, `anomaly_records`, `notification_records`, `crop_recommendations`

---

## 🚀 How to Run (Windows PowerShell)

### Quick Launch (Both Servers)
```powershell
cd "c:\Users\harshitha\OneDrive\Desktop\Resource ai"
.\start_resourcetwin.ps1
```

### Manual Launch
```powershell
# Terminal 1 — Flask Backend (http://127.0.0.1:5000)
cd "c:\Users\harshitha\OneDrive\Desktop\Resource ai\backend"
.\.venv\Scripts\python.exe run.py

# Terminal 2 — React Frontend (http://localhost:5173)
cd "c:\Users\harshitha\OneDrive\Desktop\Resource ai\frontend"
npm run dev
```

### Verification
```powershell
# Backend & ML test suite
backend\.venv\Scripts\python.exe backend\tests\test_upgrade_suite.py

# Frontend production build
npm --prefix frontend run build
```

---

## 🔐 Demo Accounts (Local Development)

Login role tabs appear in order: **Admin**, **Analyst**, **Farmer**, **Citizen**.

| Role | Email | Password | Landing Route |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@resourcetwin.local` | `Admin@123` | `/admin` |
| **Analyst** | `analyst@resourcetwin.local` | `Analyst@123` | `/analyst` |
| **Farmer** | `farmer@resourcetwin.local` | `Farmer@123` | `/farmer` |
| **Citizen** | `citizen@resourcetwin.local` | `Citizen@123` | `/citizen` |
#   R e s o u r c e - A i  
 