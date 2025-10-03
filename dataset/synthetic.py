import pandas as pd
import mysql.connector
import math

# MySQL connection
conn = mysql.connector.connect(
    host="localhost",
    user="root",
    password="YourRootPassword",
    database="metro"
)
cursor = conn.cursor()

# Mapping of CSV → Table
csv_to_table = {
    "jobcards.csv": "jobcards",
    "certificates.csv": "certificates",
    "mileage.csv": "mileage",
    "cleaning.csv": "cleaning",
    "branding.csv": "branding",
    "stabling.csv": "stabling",
    "overrides.csv": "overrides"
}

def clean_value(x):
    """Convert NaN/NaT to None so MySQL accepts it as NULL"""
    if pd.isna(x) or (isinstance(x, float) and math.isnan(x)):
        return None
    return x

# Load each CSV into MySQL
for csv_file, table in csv_to_table.items():
    print(f"Loading {csv_file} into {table}...")
    df = pd.read_csv(csv_file)
    
    # Clean NaN values
    df = df.applymap(clean_value)
    
    # Generate column placeholders dynamically
    cols = ", ".join(df.columns)
    placeholders = ", ".join(["%s"] * len(df.columns))
    insert_sql = f"INSERT INTO {table} ({cols}) VALUES ({placeholders})"
    
    # Convert DataFrame rows to tuples
    data = [tuple(x) for x in df.to_numpy()]
    
    # Insert all rows
    cursor.executemany(insert_sql, data)
    conn.commit()

print("✅ All CSVs loaded into MySQL successfully (NaN → NULL handled).")

cursor.close()
conn.close()
