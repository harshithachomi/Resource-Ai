
import pandas as pd
from pathlib import Path

print("Starting electricity preprocessing...")

# Project paths
BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = BASE_DIR / "datasets" / "india_yearly_full_release_long_format.csv"

OUTPUT_DIR = BASE_DIR / "processed_data"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# 1. Load dataset
print("Loading electricity dataset...")

df = pd.read_csv(INPUT_FILE)

print("Original shape:", df.shape)
print("Columns:", df.columns.tolist())

# 2. Remove unwanted spaces
for col in df.select_dtypes(include=["object", "string"]).columns:
    df[col] = df[col].str.strip()

# 3. Convert numeric columns
numeric_columns = [
    "Year",
    "Value",
    "YoY absolute change",
    "YoY % change"
]

for col in numeric_columns:
    df[col] = pd.to_numeric(df[col], errors="coerce")

# 4. Remove duplicate records
df = df.drop_duplicates()

# 5. Remove rows without essential information
df = df.dropna(
    subset=["State", "Year", "Category", "Value"]
)

# 6. Keep states and union territories
df = df[
    df["State type"].isin(["state", "Union territory"])
].copy()

# 7. Save cleaned long-format data
cleaned_file = OUTPUT_DIR / "electricity_cleaned_long.csv"

df.to_csv(cleaned_file, index=False)

# 8. Create feature names
df["Feature"] = (
    df["Category"].astype(str) + "_" +
    df["Subcategory"].astype(str) + "_" +
    df["Variable"].astype(str) + "_" +
    df["Unit"].astype(str)
)

# 9. Convert long format into wide format
index_columns = [
    "Country",
    "State",
    "State code",
    "State type",
    "Year"
]

wide_df = df.pivot_table(
    index=index_columns,
    columns="Feature",
    values="Value",
    aggfunc="first"
).reset_index()

wide_df.columns.name = None

# 10. Sort records
wide_df = wide_df.sort_values(
    ["State", "Year"]
).reset_index(drop=True)

# 11. Save processed dataset
output_file = OUTPUT_DIR / "electricity_processed.csv"

wide_df.to_csv(output_file, index=False)

# 12. Display results
print("\nPreprocessing completed!")
print("Original cleaned shape:", df.shape)
print("Final processed shape:", wide_df.shape)

print("\nAvailable years:")
print(sorted(wide_df["Year"].unique()))

print("\nNumber of states and UTs:")
print(wide_df["State"].nunique())

print("\nMissing values:")
print(wide_df.isnull().sum())

print("\nFiles saved:")
print(cleaned_file)
print(output_file)
