import pandas as pd
import json
from datetime import datetime

def run_data_quality_checks(df, table, db_conn=None, log_reject_fn=None):
    """
    Checks missing values and invalid types for specified table schema.
    If db_conn and log_reject_fn are provided, will log rejects; otherwise prints.
    Returns: DataFrame of 'clean' records (passing checks), optionally logs rejects
    """
    # Define required fields per table
    required_fields = {
        "jobcards": ["jobcard_id", "trainset_id", "status", "priority", "component", "updated_ts"],
        "certificates": ["cert_type", "trainset_id", "status", "valid_from", "valid_to", "updated_ts"],
        "mileage": ["trainset_id", "odometer", "reading_ts", "cumulative_kms"],
        "cleaning": ["trainset_id", "slot", "bay", "updated_ts"],
        "branding": ["trainset_id", "brand", "hours_pending", "updated_ts"],
        "stabling": ["trainset_id", "bay", "path_cost", "updated_ts"],
        "overrides": ["trainset_id", "override_note", "updated_ts"]
    }
    numeric_checks = {
        "mileage": ["cumulative_kms"],
        "branding": ["hours_pending"],
        "stabling": ["path_cost"],
    }
    # List for cleaned data and logging rejects
    clean_rows = []
    for idx, row in df.iterrows():
        row_dict = row.to_dict()
        missing = [f for f in required_fields[table] if pd.isna(row_dict.get(f)) or row_dict.get(f) in [None,""," "]]
        invalids = []
        for ncol in numeric_checks.get(table, []):
            v = row_dict.get(ncol)
            if v not in [None,""," "]:
                try:
                    float(str(v).strip())
                except Exception:
                    invalids.append(ncol)
        if missing or invalids:
            reason = ""
            if missing:
                reason += f"Missing fields: {','.join(missing)}. "
            if invalids:
                reason += f"Invalid numeric: {','.join(invalids)}."
            if log_reject_fn and db_conn is not None:
                pk_vals = {k: row_dict[k] for k in row_dict if k.endswith("_id")}
                log_reject_fn(table, pk_vals, reason, row_dict)
            else:
                print(f"Row {idx} rejected for: {reason} Data: {row_dict}")
            continue  # skip adding
        clean_rows.append(row_dict)
    return pd.DataFrame(clean_rows)
