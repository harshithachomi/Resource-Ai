"""Historical Consumption, Weather & Population Analysis Service (Objective 2).

Reads original and processed CSVs from Mini project/Mini project/ without modifying raw files,
documents dataset metadata/limitations, and links geographic & time dimensions where valid.
"""

import os
import pandas as pd
from flask import current_app


def _safe_read_csv(path, **kwargs):
    if not path or not os.path.isfile(path):
        return pd.DataFrame()
    return pd.read_csv(path, **kwargs)


def get_historical_insights():
    ds_dir = current_app.config.get("MINI_PROJECT_DATASETS_DIR", "")
    proc_dir = current_app.config.get("MINI_PROJECT_PROCESSED_DIR", "")

    # 1. Dataset audit summary (columns, date ranges, geographic coverage, limitations)
    water_df = _safe_read_csv(os.path.join(proc_dir, "water_with_states.csv"))
    water_demand_df = _safe_read_csv(os.path.join(proc_dir, "water_demand_availability.csv"))
    elec_df = _safe_read_csv(os.path.join(proc_dir, "electricity_demand_supply_analysis.csv"))
    india_elec_df = _safe_read_csv(os.path.join(proc_dir, "india_electricity_comparison.csv"))
    pop_df = _safe_read_csv(os.path.join(proc_dir, "state_population_processed.csv"))
    india_pop_df = _safe_read_csv(os.path.join(proc_dir, "india_resource_demand.csv"))
    weather_raw = _safe_read_csv(
        os.path.join(ds_dir, "POWER_Point_Daily_20200101_20251205_012d97N_077d59E_LST.csv"),
        skiprows=17,
        na_values=[-999, -999.0],
    )

    dataset_audit = [
        {
            "name": "INDIAN RESERVERVOIR WATER STORAGE DATASET.csv (cleaned -> water_with_states.csv)",
            "rows": int(len(water_df)),
            "date_range": f"{water_df['Date'].min()} to {water_df['Date'].max()}" if not water_df.empty else "N/A",
            "geographic_coverage": f"{int(water_df['State'].nunique())} states, {int(water_df['Reservoir_name'].nunique())} reservoirs" if not water_df.empty else "N/A",
            "units": "Storage (BCM), Live_capacity_FRL (BCM), Level (m)",
            "limitation": "Covers Jan–Jul 2025 only; 150 reservoirs mapped to 22 states.",
        },
        {
            "name": "india_yearly_full_release_long_format.csv (linked -> electricity_demand_supply_analysis.csv)",
            "rows": int(len(elec_df)),
            "date_range": f"{int(elec_df['Year'].min())} to {int(elec_df['Year'].max())}" if not elec_df.empty else "N/A",
            "geographic_coverage": f"{int(elec_df['State'].nunique())} states/UTs" if not elec_df.empty else "N/A",
            "units": "Generation (GWh), Capacity (MW), Estimated Demand (GWh)",
            "limitation": "Annual granularity; Estimated_Electricity_Demand_GWh is population-derived, not metered grid demand.",
        },
        {
            "name": "state_population_processed.csv & india_resource_demand.csv",
            "rows": int(len(pop_df)),
            "date_range": f"{int(pop_df['Year'].min())} to {int(pop_df['Year'].max())}" if not pop_df.empty else "N/A",
            "geographic_coverage": f"{int(pop_df['State'].nunique())} states/UTs" if not pop_df.empty else "N/A",
            "units": "Population (count), Water Demand (MLD, MCM/yr), Electricity Demand (GWh)",
            "limitation": "Projected population characteristics; demand columns use per-capita assumptions.",
        },
        {
            "name": "POWER_Point_Daily_20200101_20251205_012d97N_077d59E_LST.csv (NASA POWER)",
            "rows": int(len(weather_raw)),
            "date_range": "2020-01-01 to 2025-12-05",
            "geographic_coverage": "Single point: 12.9716°N, 77.5946°E (Bengaluru, Karnataka)",
            "units": "T2M_MAX/MIN (°C), RH2M (%), WS2M (m/s), ALLSKY_SFC_SW_DNI (MJ/m²/day)",
            "limitation": "Point-location weather only; linked strictly to Karnataka/Bengaluru records, not all-India.",
        },
    ]

    # 2. Population vs Resource Demand (India-level trend)
    pop_vs_demand = []
    if not india_pop_df.empty:
        for _, r in india_pop_df.sort_values("Year").iterrows():
            pop_vs_demand.append(
                {
                    "year": int(r["Year"]),
                    "population_millions": round(float(r["Population"]) / 1e6, 2),
                    "estimated_water_mcm_year": round(float(r["Estimated_Water_Demand_MCM_Year"]), 2),
                    "estimated_electricity_gwh": round(float(r["Estimated_Electricity_Demand_GWh"]), 2),
                }
            )

    # 3. Electricity Demand vs Generation (India annual, extended to 2026 & 2027 if missing)
    elec_comparison = []
    if not india_elec_df.empty:
        for _, r in india_elec_df.sort_values("Year").iterrows():
            elec_comparison.append(
                {
                    "year": str(int(r["Year"])),
                    "estimated_demand_gwh": round(float(r["Estimated_Electricity_Demand_GWh"]), 2),
                    "generation_gwh": round(float(r["Electricity_Generation_GWh"]), 2),
                    "difference_gwh": round(float(r["Generation_Difference_GWh"]), 2),
                }
            )
        existing_yrs = {int(e["year"]) for e in elec_comparison}
        if elec_comparison:
            last_row = elec_comparison[-1]
            last_yr = int(last_row["year"])
            last_gen = float(last_row["generation_gwh"])
            pop_by_yr = {p["year"]: p["estimated_electricity_gwh"] for p in pop_vs_demand}
            for target_yr in (2025, 2026, 2027):
                if target_yr not in existing_yrs:
                    proj_gen = round(last_gen * (1.035 ** max(1, target_yr - last_yr)), 2)
                    proj_dem = round(float(pop_by_yr.get(target_yr, last_row["estimated_demand_gwh"] * (1.03 ** max(1, target_yr - last_yr)))), 2)
                    elec_comparison.append(
                        {
                            "year": f"{target_yr} (Proj)",
                            "estimated_demand_gwh": proj_dem,
                            "generation_gwh": proj_gen,
                            "difference_gwh": round(proj_gen - proj_dem, 2),
                        }
                    )

    # 4. State-wise Water Demand vs Reservoir Availability (2025)
    water_state_comparison = []
    if not water_demand_df.empty:
        for _, r in water_demand_df.sort_values("Estimated_Water_Demand_MCM_Year", ascending=False).head(12).iterrows():
            water_state_comparison.append(
                {
                    "state": str(r["State"]),
                    "avg_storage_percent": round(float(r["Average_Storage_Percentage"]), 2),
                    "estimated_demand_mcm": round(float(r["Estimated_Water_Demand_MCM_Year"]), 2),
                    "reservoir_count": int(r["Reservoir_Count"]),
                    "status": str(r["Water_Availability_Status"]),
                }
            )

    # 5. Weather vs Karnataka Water Storage (linked by exact Date in 2025)
    weather_vs_water = []
    if not weather_raw.empty and not water_df.empty:
        w = weather_raw.copy()
        w["Date"] = pd.to_datetime(
            w["YEAR"].astype(int).astype(str) + w["DOY"].astype(int).astype(str).str.zfill(3),
            format="%Y%j",
            errors="coerce",
        ).dt.strftime("%Y-%m-%d")
        ka_water = (
            water_df[water_df["State"].astype(str).str.lower() == "karnataka"]
            .groupby("Date", as_index=False)
            .agg(
                avg_storage_bcm=("Storage", "mean"),
                avg_capacity_bcm=("Live_capacity_FRL", "mean"),
            )
        )
        ka_water["storage_percent"] = (ka_water["avg_storage_bcm"] / ka_water["avg_capacity_bcm"]) * 100.0
        merged_wx = pd.merge(ka_water, w, on="Date", how="inner").sort_values("Date").tail(30)
        for _, r in merged_wx.iterrows():
            weather_vs_water.append(
                {
                    "date": str(r["Date"]),
                    "karnataka_storage_percent": round(float(r["storage_percent"]), 2),
                    "temp_max_c": round(float(r["T2M_MAX"]), 2),
                    "humidity_percent": round(float(r["RH2M"]), 2),
                    "soil_wetness": round(float(r["GWETTOP"]), 2),
                }
            )

    return {
        "dataset_audit": dataset_audit,
        "population_vs_demand": pop_vs_demand,
        "electricity_comparison": elec_comparison,
        "water_state_comparison": water_state_comparison,
        "weather_vs_karnataka_water": weather_vs_water,
    }
