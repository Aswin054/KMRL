from copy import deepcopy
from datetime import datetime
from typing import Dict, Any, List

# Import your own scoring and rule modules (adjust the import paths as needed)
from multi_objective_scoring import (
    calculate_multi_objective_score,
    DEFAULT_WEIGHTS
)
from rules_engine import run_rules, parse_datetime

def apply_scenario_modifications(base_trainset: Dict[str, Any], scenario_changes: Dict[str, Any]) -> Dict[str, Any]:
    """
    Apply scenario modifications to a cloned base trainset data.
    Does not mutate the original base_trainset.
    """
    trainset = deepcopy(base_trainset)
    
    # Update certificates if present
    cert_updates = scenario_changes.get("active_certificates")
    if cert_updates:
        current_certs = {c['cert_type']: c for c in trainset.get("active_certificates", [])}
        for cert in cert_updates:
            ctype = cert.get("cert_type")
            if ctype:
                current_certs[ctype] = cert
        trainset["active_certificates"] = list(current_certs.values())

    # Update jobcards if present
    jobcard_updates = scenario_changes.get("latest_jobcards")
    if jobcard_updates:
        current_jcs = {jc['jobcard_id']: jc for jc in trainset.get("latest_jobcards", [])}
        for jc in jobcard_updates:
            jc_id = jc.get("jobcard_id")
            if jc_id:
                current_jcs[jc_id] = jc
        trainset["latest_jobcards"] = list(current_jcs.values())

    # Branding updates
    branding_updates = scenario_changes.get("branding_commits")
    if branding_updates is not None:
        trainset["branding_commits"] = branding_updates

    # Stabling position update
    stabling_update = scenario_changes.get("stabling_position")
    if stabling_update:
        trainset["stabling_position"] = stabling_update

    # Manual override update
    manual_override_update = scenario_changes.get("manual_overrides")
    if manual_override_update:
        trainset["manual_overrides"] = manual_override_update

    # Mileage updates
    mileage_update = scenario_changes.get("cumulative_kms")
    if mileage_update is not None:
        trainset["cumulative_kms"] = mileage_update

    last_mileage_ts_update = scenario_changes.get("last_mileage_ts")
    if last_mileage_ts_update:
        if isinstance(last_mileage_ts_update, str):
            trainset["last_mileage_ts"] = last_mileage_ts_update
        else:
            trainset["last_mileage_ts"] = last_mileage_ts_update.strftime("%Y-%m-%d %H:%M:%S")

    # Cleaning schedule
    cleaning_updates = scenario_changes.get("scheduled_cleaning")
    if cleaning_updates is not None:
        trainset["scheduled_cleaning"] = cleaning_updates

    return trainset

def simulate_scenario(
    canonical_dataset: List[Dict[str, Any]],
    target_trainset_id: str,
    scenario_changes: Dict[str, Any],
    weights: Dict[str, float] = None,
    departure_ts: Any = None,
) -> Dict[str, Any]:
    """
    Simulate a what-if scenario on a target trainset within the canonical dataset.
    Returns recalculated scoring and rules results for the modified trainset plus a baseline comparison.
    """
    if weights is None:
        weights = DEFAULT_WEIGHTS

    if departure_ts is None:
        departure_ts = datetime.now()
    else:
        if isinstance(departure_ts, str):
            departure_ts = parse_datetime(departure_ts)

    base_trainset = next((ts for ts in canonical_dataset if ts["trainset_id"] == target_trainset_id), None)
    if base_trainset is None:
        raise ValueError(f"Trainset {target_trainset_id} not found in canonical data")

    simulated_trainset = apply_scenario_modifications(base_trainset, scenario_changes)

    # Create simulated canonical dataset replacing only target trainset
    simulated_canonical = [
        simulated_trainset if ts["trainset_id"] == target_trainset_id else ts
        for ts in canonical_dataset
    ]

    baseline_score = calculate_multi_objective_score(base_trainset, weights)
    simulated_score = calculate_multi_objective_score(simulated_trainset, weights)

    baseline_rules = [
        r for r in run_rules(canonical_dataset, departure_ts)
        if r['trainset'] == target_trainset_id or r['trainset'] == "ALL"
    ]
    simulated_rules = [
        r for r in run_rules(simulated_canonical, departure_ts)
        if r['trainset'] == target_trainset_id or r['trainset'] == "ALL"
    ]

    return {
        "trainset_id": target_trainset_id,
        "baseline": {
            "scores": baseline_score,
            "rules": baseline_rules,
            "data": base_trainset,
        },
        "simulated": {
            "scores": simulated_score,
            "rules": simulated_rules,
            "data": simulated_trainset,
        }
    }

# Example for standalone testing
if __name__ == "__main__":
    # Mock canonical dataset for TS-01
    example_canonical = [
        {
            "trainset_id": "TS-01",
            "active_certificates": [
                {"cert_type": "rolling_stock", "status": "VALID", "valid_to": "2025-09-20 12:00:00"},
                {"cert_type": "signalling", "status": "VALID", "valid_to": "2025-09-15 12:00:00"},
                {"cert_type": "telecom", "status": "VALID", "valid_to": "2025-09-25 12:00:00"}
            ],
            "latest_jobcards": [
                {"jobcard_id": "JC-2001", "status": "CLOSED", "priority": "P1"},
                {"jobcard_id": "JC-2002", "status": "OPEN", "priority": "P3"}
            ],
            "cumulative_kms": 125000,
            "last_mileage_ts": "2025-09-10 10:00:00",
            "branding_commits": [{"hours_pending": 8}],
            "stabling_position": {"path_cost": 10, "bay": "Bay-3"},
            "manual_overrides": {"override_note": "None"},
            "scheduled_cleaning": []
        }
    ]

    # Hypothetical scenario: apply "Hold for telecom clearance" and open P1 jobcard
    scenario_modifications = {
        "manual_overrides": {"override_note": "Hold for telecom clearance"},
        "latest_jobcards": [
            {"jobcard_id": "JC-2002", "status": "OPEN", "priority": "P1", "component": "Doors"}
        ]
    }

    result = simulate_scenario(example_canonical, "TS-01", scenario_modifications)
    print("Baseline Scores:", result["baseline"]["scores"])
    print("Simulated Scores:", result["simulated"]["scores"])
    print("Baseline Rules:", result["baseline"]["rules"])
    print("Simulated Rules:", result["simulated"]["rules"])
