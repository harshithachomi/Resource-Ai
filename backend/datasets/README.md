# Original Training Datasets Directory

Keep your three original training CSV datasets here (for Water, Electricity, and Food models).

You do **not** need to bulk-insert all training rows into MySQL. When you open **Reports & Datasets** in the application, ResourceTwin automatically indexes the metadata and file paths of CSV files located here into the MySQL `datasets` table, while keeping the raw training files intact on disk.
