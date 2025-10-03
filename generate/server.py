import os
import io
import json
from datetime import datetime, timedelta
from flask import Flask, request, jsonify, send_file
import pandas as pd
import mysql.connector
from flask_cors import CORS
from rules_engine import run_rules
from collections import defaultdict
import logging
from typing import Dict

from multi_objective_scoring import (
    rank_trainsets,
    DEFAULT_WEIGHTS,
    validate_weights,
    calculate_multi_objective_score
)

from data_quality import run_data_quality_checks
from data_harmonization import DataHarmonizer

# Import the What-If Scenario Simulator
from simulator import simulate_scenario

# Database configuration
DB = {
    "host": "localhost",
    "user": "root",
    "password": "YourRootPassword",  # your actual password here
    "database": "metro",
    "auth_plugin": "mysql_native_password"
}

ALLOWED_FILENAMES = {
    "jobcards": "jobcards.csv",
    "certificates": "certificates.csv",
    "mileage": "mileage.csv",
    "cleaning": "cleaning.csv",
    "branding": "branding.csv",
    "stabling": "stabling.csv",
    "overrides": "overrides.csv"
}

UPLOAD_FOLDER = "./uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app = Flask(__name__)
CORS(app)

# Configure logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

# Add no-cache headers to prevent caching issues
@app.after_request
def add_no_cache_headers(response):
    """Disable caching for all API responses to ensure fresh data"""
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, public, max-age=0'
    response.headers['Pragma'] = 'no-cache' 
    response.headers['Expires'] = '0'
    return response

def get_conn():
    return mysql.connector.connect(**DB)

def df_clean(df: pd.DataFrame) -> pd.DataFrame:
    df = df.replace({pd.NA: None})
    df = df.where(pd.notnull(df), None)
    for col in df.columns:
        if df[col].dtype == "object":
            df[col] = df[col].apply(lambda x: x.strip() if isinstance(x, str) else x)
    try:
        df = df.drop_duplicates()
    except Exception:
        pass
    return df

def truncate_table(table: str):
    conn = get_conn()
    cursor = conn.cursor()
    cursor.execute(f"TRUNCATE TABLE {table}")
    conn.commit()
    cursor.close()
    conn.close()

def log_reject(source_table, pk_vals, reason, raw_row):
    conn = get_conn()
    cursor = conn.cursor()
    sql = """
        INSERT INTO data_quality_rejects (source_table, pk_vals, reason, raw_row)
        VALUES (%s, %s, %s, %s)
    """
    cursor.execute(sql, (
        source_table,
        json.dumps(pk_vals),
        reason,
        json.dumps(raw_row, default=str)
    ))
    conn.commit()
    cursor.close()
    conn.close()

def ingest_dataframe_to_table(df: pd.DataFrame, table: str):
    df = df_clean(df)
    if df.empty:
        logger.warning(f"DataFrame is empty for table {table}")
        return 0

    df = run_data_quality_checks(df, table, db_conn=get_conn(), log_reject_fn=log_reject)
    if df.empty:
        logger.warning(f"DataFrame is empty after data quality checks for table {table}")
        return 0

    table_columns_map = {
        "jobcards": ["jobcard_id", "trainset_id", "status", "priority", "component", "updated_ts"],
        "certificates": ["cert_type", "trainset_id", "status", "valid_from", "valid_to", "updated_ts"],
        "mileage": ["trainset_id", "odometer", "reading_ts", "cumulative_kms"],
        "cleaning": ["trainset_id", "slot", "bay", "updated_ts"],
        "branding": ["trainset_id", "brand", "hours_pending", "updated_ts"],
        "stabling": ["trainset_id", "bay", "path_cost", "updated_ts"],
        "overrides": ["trainset_id", "override_note", "updated_ts"],
    }

    expected_cols = table_columns_map.get(table)
    if not expected_cols:
        raise ValueError(f"Unknown table {table}")

    filtered_rows = []
    for _, row in df.iterrows():
        row_dict = {}
        for col in expected_cols:
            v = row.get(col, None)
            if pd.isna(v) or (isinstance(v, str) and v.strip() == ""):
                row_dict[col] = None
            else:
                row_dict[col] = v
        filtered_rows.append(row_dict)

    conn = get_conn()
    cursor = conn.cursor()
    cols = ", ".join(expected_cols)
    placeholders = ", ".join(["%s"] * len(expected_cols))
    sql = f"INSERT INTO {table} ({cols}) VALUES ({placeholders}) ON DUPLICATE KEY UPDATE " + \
          ", ".join([f"{c}=VALUES({c})" for c in expected_cols])

    inserted_count = 0
    for row_dict in filtered_rows:
        try:
            if table == "mileage":
                if not row_dict.get("reading_ts"):
                    row_dict["reading_ts"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                if row_dict.get("odometer") is None and row_dict.get("cumulative_kms") is not None:
                    row_dict["odometer"] = row_dict["cumulative_kms"]
            if table in ["branding", "stabling"]:
                if not row_dict.get("updated_ts"):
                    row_dict["updated_ts"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            for k, v in row_dict.items():
                if isinstance(v, datetime):
                    row_dict[k] = v.strftime("%Y-%m-%d %H:%M:%S")
            cursor.execute(sql, tuple(row_dict[col] for col in expected_cols))
            inserted_count += 1
        except Exception as e:
            logger.error(f"Failed to insert row for {table}: {e}")
            continue
    conn.commit()
    cursor.close()
    conn.close()
    logger.info(f"Inserted {inserted_count} rows into {table}")
    return inserted_count

# Helper function to map frontend weight parameters to internal keys
def get_weights_from_request_args(args):
    """Map frontend query parameter names to internal scoring weight keys"""
    weight_mapping = {
        'service_weight': 'service_readiness',
        'reliability_weight': 'fleet_reliability',
        'branding_weight': 'branding_exposure',
        'cost_weight': 'operational_cost',
        'flexibility_weight': 'flexibility_reserve',
    }
    
    weights = {}
    for param_key, internal_key in weight_mapping.items():
        try:
            value = args.get(param_key)
            if value is not None:
                weights[internal_key] = float(value)
            else:
                weights[internal_key] = DEFAULT_WEIGHTS.get(internal_key, 0.2)
        except (ValueError, TypeError):
            weights[internal_key] = DEFAULT_WEIGHTS.get(internal_key, 0.2)
    
    return weights

def store_harmonized_data(harmonized_data: Dict) -> int:
    """Store harmonized data in appropriate tables"""
    conn = get_conn()
    cursor = conn.cursor()
    inserted_count = 0
    
    try:
        source = harmonized_data.get('source')
        
        if source == 'whatsapp':
            # Store WhatsApp communications
            for comm in harmonized_data.get('trainset_communications', []):
                cursor.execute("""
                    INSERT INTO harmonized_communications 
                    (trainset_id, source, timestamp, sender, content, message_type)
                    VALUES (%s, %s, %s, %s, %s, %s)
                """, (
                    comm['trainset_id'], 'whatsapp', comm['timestamp'],
                    comm['sender'], comm['content'], 'communication'
                ))
                inserted_count += 1
            
            # Store incidents
            for incident in harmonized_data.get('incidents', []):
                cursor.execute("""
                    INSERT INTO harmonized_incidents 
                    (trainset_id, source, timestamp, reporter, description, priority)
                    VALUES (%s, %s, %s, %s, %s, %s)
                """, (
                    incident['trainset_id'], 'whatsapp', incident['timestamp'],
                    incident['reporter'], incident['description'], incident['priority']
                ))
                inserted_count += 1
        
        elif source == 'manual_override':
            cursor.execute("""
                INSERT INTO harmonized_overrides 
                (trainset_id, source, override_type, reason, timestamp, authorized_by, expiry)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
            """, (
                harmonized_data['trainset_id'], 'manual_override',
                harmonized_data['override_type'], harmonized_data['reason'],
                harmonized_data['timestamp'], harmonized_data['authorized_by'],
                harmonized_data['expiry']
            ))
            inserted_count += 1
        
        elif source == 'departmental_export':
            for record in harmonized_data.get('records', []):
                cursor.execute("""
                    INSERT INTO harmonized_departmental_data 
                    (trainset_id, department, data_type, data_content, timestamp)
                    VALUES (%s, %s, %s, %s, %s)
                """, (
                    record.get('trainset_id'),
                    harmonized_data.get('department'),
                    harmonized_data.get('data_type'),
                    json.dumps(record, default=str),
                    record.get('timestamp', datetime.now())
                ))
                inserted_count += 1
        
        conn.commit()
        logger.info(f"Stored {inserted_count} harmonized records")
    except Exception as e:
        conn.rollback()
        logger.error(f"Failed to store harmonized data: {e}")
        raise e
    finally:
        cursor.close()
        conn.close()
    
    return inserted_count

def get_latest_canonical_data():
    """Helper function to retrieve the latest canonical dataset"""
    conn = get_conn()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT * FROM canonical_trainset_snapshot
        WHERE snapshot_ts = (SELECT MAX(snapshot_ts) FROM canonical_trainset_snapshot)
        ORDER BY trainset_id
    """)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    
    trainsets = []
    for r in rows:
        for k, v in r.items():
            if isinstance(v, datetime):
                r[k] = v.isoformat()
        for field in ["latest_jobcards", "active_certificates", "scheduled_cleaning",
                      "branding_commits", "stabling_position", "manual_overrides", "harmonized_data"]:
            if r.get(field) and isinstance(r[field], str):
                try:
                    r[field] = json.loads(r[field])
                except:
                    r[field] = []
        trainsets.append(r)
    
    return trainsets

@app.route("/quality/alerts", methods=["GET"])
def get_quality_alerts():
    conn = get_conn()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM data_quality_alerts ORDER BY created_ts DESC LIMIT 100")
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    for r in rows:
        for k, v in r.items():
            if isinstance(v, datetime):
                r[k] = v.isoformat()
    return jsonify(rows)

@app.route("/quality/rejects", methods=["GET"])
def get_quality_rejects():
    conn = get_conn()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM data_quality_rejects ORDER BY created_ts DESC LIMIT 100")
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    for r in rows:
        for k, v in r.items():
            if isinstance(v, datetime):
                r[k] = v.isoformat()
    return jsonify(rows)

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"ok": True, "time": datetime.now().isoformat()})

# ============================================
# NEW ROUTE: What-If Scenario Simulation
# ============================================
@app.route("/simulate", methods=["POST"])
def simulate_what_if():
    """
    Endpoint for What-If Scenario Simulation
    
    Expected JSON payload:
    {
        "trainset_id": "TS-01",
        "scenario_changes": {
            "manual_overrides": {"override_note": "Hold for telecom clearance"},
            "latest_jobcards": [{"jobcard_id": "JC-2002", "status": "OPEN", "priority": "P1"}],
            // ... other changes
        },
        "weights": {  // optional, uses defaults if not provided
            "service_readiness": 0.35,
            "fleet_reliability": 0.25,
            // ...
        },
        "departure_ts": "2025-09-16 14:00:00"  // optional, uses current time if not provided
    }
    """
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({"error": "No JSON data provided"}), 400
        
        trainset_id = data.get("trainset_id")
        scenario_changes = data.get("scenario_changes", {})
        weights = data.get("weights", DEFAULT_WEIGHTS)
        departure_ts = data.get("departure_ts")
        
        if not trainset_id:
            return jsonify({"error": "trainset_id is required"}), 400
        
        if not scenario_changes:
            return jsonify({"error": "scenario_changes is required"}), 400
        
        # Validate weights if provided
        if weights != DEFAULT_WEIGHTS:
            valid, msg = validate_weights(weights)
            if not valid:
                return jsonify({"error": f"Invalid weights: {msg}"}), 400
        
        # Get latest canonical dataset
        canonical_dataset = get_latest_canonical_data()
        
        if not canonical_dataset:
            return jsonify({"error": "No canonical data available. Please upload data first."}), 404
        
        # Run the simulation
        simulation_result = simulate_scenario(
            canonical_dataset=canonical_dataset,
            target_trainset_id=trainset_id,
            scenario_changes=scenario_changes,
            weights=weights,
            departure_ts=departure_ts
        )
        
        # Add comparison metadata
        baseline_score = simulation_result["baseline"]["scores"]["total_score"]
        simulated_score = simulation_result["simulated"]["scores"]["total_score"]
        score_change = simulated_score - baseline_score
        score_change_percent = (score_change / baseline_score * 100) if baseline_score > 0 else 0
        
        # Count rule changes
        baseline_rule_failures = sum(1 for r in simulation_result["baseline"]["rules"] if not r.get("ok", True))
        simulated_rule_failures = sum(1 for r in simulation_result["simulated"]["rules"] if not r.get("ok", True))
        rule_improvement = baseline_rule_failures - simulated_rule_failures
        
        simulation_result["comparison"] = {
            "score_change": round(score_change, 4),
            "score_change_percent": round(score_change_percent, 2),
            "baseline_rule_failures": baseline_rule_failures,
            "simulated_rule_failures": simulated_rule_failures,
            "rule_improvement": rule_improvement,
            "overall_impact": "positive" if score_change > 0 and rule_improvement >= 0 else 
                            "negative" if score_change < 0 or rule_improvement < 0 else "neutral"
        }
        
        logger.info(f"Simulation completed for {trainset_id} with {score_change:+.4f} score change")
        
        return jsonify({
            "status": "success",
            "simulation": simulation_result,
            "timestamp": datetime.now().isoformat()
        })
        
    except ValueError as ve:
        logger.error(f"Simulation validation error: {ve}")
        return jsonify({"error": str(ve)}), 400
    except Exception as e:
        logger.error(f"Simulation failed: {e}")
        return jsonify({"error": f"Simulation failed: {str(e)}"}), 500

@app.route("/upload", methods=["POST"])
def upload():
    replace = request.args.get("replace", "1") == "1"
    results = {}
    
    if replace:
        for table in ALLOWED_FILENAMES:
            try:
                truncate_table(table)
                results[f"{table}_truncate"] = "ok"
            except Exception as e:
                results[f"{table}_truncate"] = f"error: {e}"
                logger.error(f"Failed to truncate table {table}: {e}")
    
    for key in ALLOWED_FILENAMES:
        upload_file = request.files.get(key)
        if not upload_file:
            results[key] = {"status": "missing"}
            continue
        path = os.path.join(UPLOAD_FOLDER, ALLOWED_FILENAMES[key])
        upload_file.save(path)
        try:
            df = pd.read_csv(path)
            count = ingest_dataframe_to_table(df, key)
            results[key] = {"status": "ok", "rows": count}
        except Exception as e:
            results[key] = {"status": "error", "message": str(e)}
            logger.error(f"Failed to ingest file {key}: {e}")
    
    try:
        created = create_canonical_snapshot()
        results["snapshot"] = {"status": "ok", "created_rows": created}
        
        # Verify snapshot was created
        conn = get_conn()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM canonical_trainset_snapshot WHERE snapshot_ts = (SELECT MAX(snapshot_ts) FROM canonical_trainset_snapshot)")
        rows = cursor.fetchall()
        cursor.close()
        conn.close()
        
        trainsets = []
        for row in rows:
            for field in ["latest_jobcards","active_certificates","scheduled_cleaning",
                          "branding_commits","stabling_position","manual_overrides", "harmonized_data"]:
                if row.get(field) and isinstance(row[field], str):
                    try:
                        row[field] = json.loads(row[field])
                    except Exception:
                        row[field] = []
            trainsets.append(row)
        
        rule_results = run_rules(trainsets, departure_ts=datetime.now())
        results["rules"] = rule_results
        
    except Exception as e:
        results["snapshot"] = {"status": "error", "message": str(e)}
        logger.error(f"Failed to create canonical snapshot: {e}")
    
    return jsonify(results)

# Data Harmonization Routes
@app.route("/harmonize/whatsapp", methods=["POST"])
def harmonize_whatsapp():
    """Process WhatsApp chat exports"""
    try:
        data = request.get_json()
        whatsapp_export = data.get('export_text', '')
        
        harmonizer = DataHarmonizer()
        harmonized_data = harmonizer.harmonize_whatsapp_data(whatsapp_export)
        
        # Store harmonized data
        inserted = store_harmonized_data(harmonized_data)
        
        # Rebuild canonical snapshot to include new harmonized data
        if inserted > 0:
            logger.info("Rebuilding canonical snapshot to include new harmonized data")
            create_canonical_snapshot()
        
        return jsonify({
            "status": "success",
            "records_processed": inserted,
            "data": harmonized_data,
            "canonical_updated": inserted > 0
        })
    except Exception as e:
        logger.error(f"WhatsApp harmonization failed: {e}")
        return jsonify({"error": str(e)}), 500

@app.route("/harmonize/upload", methods=["POST"])
def harmonize_upload():
    """Handle heterogeneous file uploads"""
    try:
        results = {}
        harmonizer = DataHarmonizer()
        total_inserted = 0
        
        for file_key in request.files:
            file = request.files[file_key]
            data_source = request.form.get(f'{file_key}_source', 'unknown')
            
            # Determine file type and process accordingly
            if file.filename.endswith('.csv'):
                df = pd.read_csv(file)
                harmonized = harmonizer.harmonize_data(data_source, df)
            elif file.filename.endswith('.json'):
                json_data = json.load(file)
                harmonized = harmonizer.harmonize_data(data_source, json_data)
            elif file.filename.endswith('.txt'):
                text_data = file.read().decode('utf-8')
                harmonized = harmonizer.harmonize_data(data_source, text_data)
            else:
                results[file_key] = {"status": "unsupported_format"}
                continue
            
            # Store harmonized data
            inserted = store_harmonized_data(harmonized)
            total_inserted += inserted
            results[file_key] = {
                "status": "success",
                "source": data_source,
                "records": inserted
            }
        
        # Rebuild canonical snapshot if any data was inserted
        if total_inserted > 0:
            logger.info("Rebuilding canonical snapshot to include new harmonized data")
            create_canonical_snapshot()
        
        return jsonify({
            "results": results,
            "total_records": total_inserted,
            "canonical_updated": total_inserted > 0
        })
    except Exception as e:
        logger.error(f"File harmonization failed: {e}")
        return jsonify({"error": str(e)}), 500

@app.route("/harmonize/manual", methods=["POST"])
def harmonize_manual():
    """Process manual data entry"""
    try:
        data = request.get_json()
        harmonizer = DataHarmonizer()
        
        harmonized_data = harmonizer.harmonize_manual_override(data)
        inserted = store_harmonized_data(harmonized_data)
        
        # Rebuild canonical snapshot
        if inserted > 0:
            logger.info("Rebuilding canonical snapshot to include new manual override")
            create_canonical_snapshot()
        
        return jsonify({
            "status": "success",
            "records_processed": inserted,
            "canonical_updated": inserted > 0
        })
    except Exception as e:
        logger.error(f"Manual harmonization failed: {e}")
        return jsonify({"error": str(e)}), 500

@app.route("/harmonize/data", methods=["GET"])
def get_harmonized_data():
    """Retrieve harmonized data"""
    try:
        conn = get_conn()
        cursor = conn.cursor(dictionary=True)
        
        # Get communications
        cursor.execute("""
            SELECT * FROM harmonized_communications 
            ORDER BY timestamp DESC LIMIT 100
        """)
        communications = cursor.fetchall()
        
        # Get incidents
        cursor.execute("""
            SELECT * FROM harmonized_incidents 
            ORDER BY timestamp DESC LIMIT 100
        """)
        incidents = cursor.fetchall()
        
        # Get overrides
        cursor.execute("""
            SELECT * FROM harmonized_overrides 
            WHERE active = TRUE
            ORDER BY timestamp DESC LIMIT 100
        """)
        overrides = cursor.fetchall()
        
        cursor.close()
        conn.close()
        
        # Convert datetime objects to ISO format
        for dataset in [communications, incidents, overrides]:
            for record in dataset:
                for k, v in record.items():
                    if isinstance(v, datetime):
                        record[k] = v.isoformat()
        
        return jsonify({
            "communications": communications,
            "incidents": incidents,
            "overrides": overrides
        })
    except Exception as e:
        logger.error(f"Failed to retrieve harmonized data: {e}")
        return jsonify({"error": str(e)}), 500

def create_canonical_snapshot():
    logger.info("Starting canonical snapshot creation with harmonized data integration")
    conn = get_conn()
    cursor = conn.cursor(dictionary=True)
    
    # Get all distinct trainset IDs from all sources including harmonized tables
    cursor.execute("""
        SELECT DISTINCT trainset_id FROM (
            SELECT trainset_id FROM mileage
            UNION SELECT trainset_id FROM jobcards
            UNION SELECT trainset_id FROM certificates
            UNION SELECT trainset_id FROM cleaning
            UNION SELECT trainset_id FROM branding
            UNION SELECT trainset_id FROM stabling
            UNION SELECT trainset_id FROM overrides
            UNION SELECT trainset_id FROM harmonized_communications WHERE trainset_id IS NOT NULL
            UNION SELECT trainset_id FROM harmonized_incidents WHERE trainset_id IS NOT NULL
            UNION SELECT trainset_id FROM harmonized_overrides WHERE trainset_id IS NOT NULL
        ) x
        WHERE trainset_id IS NOT NULL AND trainset_id <> '';
    """)
    rows = cursor.fetchall()
    trainsets = [r['trainset_id'] for r in rows]
    logger.info(f"Found {len(trainsets)} trainsets to process (including harmonized data): {trainsets}")
    
    if not trainsets:
        logger.warning("No trainsets found in any table")
        cursor.close()
        conn.close()
        return 0
    
    inserted = 0
    ts_base = datetime.now()
    
    for idx, ts in enumerate(trainsets):
        logger.debug(f"Processing trainset: {ts}")
        snapshot_ts = ts_base + timedelta(microseconds=idx)
        
        # Fetch jobcards
        cursor.execute("""
            SELECT jobcard_id, status, priority, component, updated_ts
            FROM jobcards
            WHERE trainset_id=%s
            ORDER BY updated_ts DESC, jobcard_id
        """, (ts,))
        jc_rows = cursor.fetchall() or []
        latest_jobcards = []
        seen_jc = set()
        for r in jc_rows:
            jc_id = r.get("jobcard_id")
            if jc_id and jc_id not in seen_jc:
                seen_jc.add(jc_id)
                latest_jobcards.append(r)
        
        # Fetch certificates
        now = datetime.now()
        cursor.execute("""
            SELECT cert_type, status, valid_from, valid_to, updated_ts
            FROM certificates
            WHERE trainset_id=%s AND status='VALID' AND (valid_to IS NULL OR valid_to >= %s)
            ORDER BY updated_ts DESC, cert_type
        """, (ts, now))
        cert_rows = cursor.fetchall() or []
        active_certs = []
        seen_ct = set()
        for r in cert_rows:
            ctype = r.get("cert_type")
            if ctype and ctype not in seen_ct:
                seen_ct.add(ctype)
                active_certs.append(r)
        
        # Fetch mileage
        cursor.execute("""
            SELECT cumulative_kms, reading_ts
            FROM mileage
            WHERE trainset_id=%s
            ORDER BY reading_ts DESC
            LIMIT 1
        """, (ts,))
        mrow = cursor.fetchone()
        cumulative_kms = float(mrow['cumulative_kms']) if mrow and mrow.get('cumulative_kms') is not None else None
        last_mileage_ts = mrow['reading_ts'] if mrow else None
        
        # Fetch cleaning
        cursor.execute("""
            SELECT slot, bay, updated_ts
            FROM cleaning
            WHERE trainset_id=%s
            ORDER BY updated_ts DESC, slot, bay
        """, (ts,))
        cl_rows = cursor.fetchall() or []
        scheduled_cleaning = []
        seen_clean = set()
        for r in cl_rows:
            key = (r.get("slot"), r.get("bay"))
            if key not in seen_clean:
                seen_clean.add(key)
                scheduled_cleaning.append(r)
        
        # Fetch branding
        cursor.execute("""
            SELECT brand, hours_pending, updated_ts
            FROM branding
            WHERE trainset_id=%s
            ORDER BY updated_ts DESC, brand
        """, (ts,))
        br_rows = cursor.fetchall() or []
        branding_commits = []
        seen_brand = set()
        for r in br_rows:
            b = r.get("brand")
            if b and b not in seen_brand:
                seen_brand.add(b)
                branding_commits.append(r)
        
        # Fetch stabling
        cursor.execute("""
            SELECT bay, path_cost, updated_ts
            FROM stabling
            WHERE trainset_id=%s
            ORDER BY updated_ts DESC
            LIMIT 1
        """, (ts,))
        srow = cursor.fetchone()
        stabling_position = srow or None
        
        # Fetch overrides
        cursor.execute("""
            SELECT override_note, updated_ts
            FROM overrides
            WHERE trainset_id=%s
            ORDER BY updated_ts DESC
            LIMIT 1
        """, (ts,))
        orow = cursor.fetchone()
        manual_overrides = orow or None
        
        # *** FETCH HARMONIZED DATA ***
        # Fetch harmonized communications
        cursor.execute("""
            SELECT sender, content, message_type, timestamp
            FROM harmonized_communications
            WHERE trainset_id=%s 
            ORDER BY timestamp DESC
            LIMIT 10
        """, (ts,))
        harmonized_comms = cursor.fetchall() or []
        
        # Fetch harmonized incidents
        cursor.execute("""
            SELECT reporter, description, priority, status, timestamp
            FROM harmonized_incidents
            WHERE trainset_id=%s
            ORDER BY timestamp DESC
            LIMIT 5
        """, (ts,))
        harmonized_incidents = cursor.fetchall() or []
        
        # Fetch active harmonized overrides
        cursor.execute("""
            SELECT override_type, reason, authorized_by, timestamp, expiry
            FROM harmonized_overrides
            WHERE trainset_id=%s AND active=TRUE 
            AND (expiry IS NULL OR expiry > %s)
            ORDER BY timestamp DESC
            LIMIT 5
        """, (ts, now))
        harmonized_overrides = cursor.fetchall() or []
        
        # Build harmonized data summary
        harmonized_data = {
            'communications': {
                'recent_messages': harmonized_comms,
                'total_count': len(harmonized_comms)
            },
            'incidents': {
                'active_incidents': harmonized_incidents,
                'open_count': len([inc for inc in harmonized_incidents if inc.get('status', 'open') == 'open'])
            },
            'overrides': {
                'active_overrides': harmonized_overrides,
                'override_count': len(harmonized_overrides)
            },
            'summary': {
                'has_communications': len(harmonized_comms) > 0,
                'has_incidents': len(harmonized_incidents) > 0,
                'has_overrides': len(harmonized_overrides) > 0,
                'last_updated': datetime.now().isoformat()
            }
        }
        
        # Insert into canonical snapshot (WITH harmonized data)
        insert_sql = """
            INSERT INTO canonical_trainset_snapshot
            (snapshot_ts, trainset_id, latest_jobcards, active_certificates, cumulative_kms,
             last_mileage_ts, scheduled_cleaning, branding_commits, stabling_position, 
             manual_overrides, harmonized_data)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        params = (
            snapshot_ts,
            ts,
            json.dumps(latest_jobcards, default=str),
            json.dumps(active_certs, default=str),
            cumulative_kms,
            last_mileage_ts,
            json.dumps(scheduled_cleaning, default=str),
            json.dumps(branding_commits, default=str),
            json.dumps(stabling_position, default=str) if stabling_position else None,
            json.dumps(manual_overrides, default=str) if manual_overrides else None,
            json.dumps(harmonized_data, default=str)
        )
        
        try:
            cursor.execute(insert_sql, params)
            inserted += 1
            logger.debug(f"Successfully inserted snapshot for trainset {ts} with harmonized data")
        except Exception as e:
            logger.error(f"Insert failed for trainset {ts}: {e}")
            print(f"Insert failed for trainset {ts}: {e}")
    
    conn.commit()
    cursor.close()
    conn.close()
    logger.info(f"Created canonical snapshot with {inserted} trainsets including harmonized data")
    return inserted

@app.route("/canonical", methods=["GET"])
def get_canonical():
    return jsonify(get_latest_canonical_data())

@app.route("/rules/checks", methods=["GET"])
def rules_checks():
    trainsets = get_latest_canonical_data()
    results = run_rules(trainsets, departure_ts=datetime.now())
    return jsonify(results)

@app.route("/rules/passed", methods=["GET"])
def rules_passed():
    trainsets = get_latest_canonical_data()
    rule_results = run_rules(trainsets, departure_ts=datetime.now())
    trainset_passes = defaultdict(list)
    for r in rule_results:
        trainset_passes[r["trainset"]].append(r.get("ok", False))
    passed_trainsets = [ts for ts, checks in trainset_passes.items() if ts != "ALL" and all(checks)]
    return jsonify({"passed_trainsets": passed_trainsets})

@app.route("/rules/ranked", methods=["GET"])
def rules_ranked():
    # Map frontend weight parameter names to internal scoring keys
    weights = get_weights_from_request_args(request.args)
    
    # Validate weights sum to approximately 1.0
    valid, msg = validate_weights(weights)
    if not valid:
        return jsonify({"error": msg}), 400
    
    try:
        trainsets = get_latest_canonical_data()
        
        # Run rules to get passed trainsets
        rule_results = run_rules(trainsets, departure_ts=datetime.now())
        trainset_passes = defaultdict(list)
        for r in rule_results:
            trainset_passes[r['trainset']].append(r.get('ok', False))
        passed_trainsets = [ts for ts, cs in trainset_passes.items() if ts != "ALL" and all(cs)]
        
        # Rank trainsets using dynamic weights
        ranked = rank_trainsets(trainsets, passed_trainsets, weights, run_rules)
        
        return jsonify({
            "ranked_trainsets": ranked,
            "weights_used": weights,
            "total_passed": len(ranked)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Debug route to manually trigger snapshot creation
@app.route("/debug/create-snapshot", methods=["POST"])
def debug_create_snapshot():
    try:
        created = create_canonical_snapshot()
        return jsonify({"status": "success", "created_rows": created})
    except Exception as e:
        logger.error(f"Debug snapshot creation failed: {e}")
        return jsonify({"status": "error", "message": str(e)}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
