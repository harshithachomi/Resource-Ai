
import pandas as pd
import time
from pathlib import Path
from geopy.geocoders import Nominatim
from geopy.extra.rate_limiter import RateLimiter

# ==========================================
# PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = BASE_DIR / "processed_data" / "cleaned_water_data.csv"
OUTPUT_FILE = BASE_DIR / "processed_data" / "reservoir_state_mapping.csv"
FINAL_FILE = BASE_DIR / "processed_data" / "water_with_states.csv"

# ==========================================
# LOAD DATA
# ==========================================

df = pd.read_csv(INPUT_FILE)

print("Dataset loaded:", df.shape)

# One record per reservoir
reservoirs = (
    df.groupby("Reservoir_name", as_index=False)
    .agg(
        Lat=("Lat", "first"),
        Long=("Long", "first"),
        Basin=("Basin", "first")
    )
)

print("Total reservoirs:", len(reservoirs))

# ==========================================
# GEOCODING
# ==========================================

geolocator = Nominatim(
    user_agent="ResourceTwin_Water_Analysis"
)

reverse = RateLimiter(
    geolocator.reverse,
    min_delay_seconds=1.1,
    max_retries=2,
    error_wait_seconds=5
)

def get_state(lat, lon):
    try:
        if pd.isna(lat) or pd.isna(lon):
            return None

        location = reverse(
            (lat, lon),
            language="en",
            exactly_one=True,
            addressdetails=True
        )

        if location is None:
            return None

        address = location.raw.get("address", {})

        return (
            address.get("state")
            or address.get("state_district")
        )

    except Exception as e:
        print("Geocoding error:", lat, lon, e)
        return None

# ==========================================
# MAP RESERVOIRS TO STATES
# ==========================================

states = []

for index, row in reservoirs.iterrows():

    state = get_state(row["Lat"], row["Long"])
    states.append(state)

    print(
        f"{index + 1}/{len(reservoirs)} | "
        f"{row['Reservoir_name']} -> {state}"
    )

reservoirs["State"] = states

# ==========================================
# SAVE MAPPING
# ==========================================

reservoirs.to_csv(OUTPUT_FILE, index=False)

# ==========================================
# MERGE STATE INTO ORIGINAL DATA
# ==========================================

df = df.merge(
    reservoirs[["Reservoir_name", "State"]],
    on="Reservoir_name",
    how="left"
)

df.to_csv(FINAL_FILE, index=False)

# ==========================================
# SUMMARY
# ==========================================

print("\nRESERVOIR STATE MAPPING COMPLETED!")

print("Total reservoirs:", len(reservoirs))
print("Successfully mapped:", reservoirs["State"].notna().sum())
print("Unmapped:", reservoirs["State"].isna().sum())

print("\nState distribution:")
print(reservoirs["State"].value_counts(dropna=False))

print("\nSaved files:")
print(OUTPUT_FILE)
print(FINAL_FILE)
