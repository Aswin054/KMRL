from datetime import datetime

# ---------------------------
# Helper: parse datetime strings safely
# ---------------------------

def parse_datetime(value):
    if isinstance(value, datetime):
        return value
    if isinstance(value, str):
        try:
            return datetime.strptime(value, "%Y-%m-%d %H:%M:%S")
        except Exception:
            pass
    return value  # Return original if parsing fails or unsupported type

# ---------------------------
# Define rules metadata
# ---------------------------

RULES = [
    {
        "code": "CERTS_VALID",
        "title": "Certificates valid at departure",
        "description": "All required certificates (rolling_stock, signalling, telecom) must be valid at departure time."
    },
    {
        "code": "SAFETY_JOBCARDS_CLOSED",
        "title": "No open safety-critical jobcards",
        "description": "Trainset must not have open safety-critical jobcards."
    },
    {
        "code": "CLEANING_SLOT_EXCLUSIVE",
        "title": "Cleaning slot exclusivity",
        "description": "Two trainsets cannot share the same cleaning slot."
    },
    {
        "code": "STABLING_GEOMETRY",
        "title": "Depot stabling adjacency",
        "description": "Trainsets must be placed only in allowable adjacent bays according to depot constraints."
    },
    {
        "code": "BRANDING_VALID",
        "title": "Branding valid",
        "description": "Branding must be present and hours_pending under threshold."
    },
    {
        "code": "MILEAGE_VALID",
        "title": "Mileage valid",
        "description": "Mileage must be above minimum required kilometers."
    }
]

# ---------------------------
# Rule check functions
# ---------------------------

def check_certs_valid(trainset, departure_ts):
    """All required certificates must be valid at departure"""
    required = {"rolling_stock", "signalling", "telecom"}
    valid_now = set()
    for c in trainset.get("active_certificates", []):
        valid_from = parse_datetime(c.get("valid_from"))
        valid_to = parse_datetime(c.get("valid_to"))
        if valid_from and valid_to:
            if valid_from <= departure_ts <= valid_to and c.get("status") == "VALID":
                valid_now.add(c["cert_type"])
    return required.issubset(valid_now)


def check_safety_jobcards(trainset):
    """No open safety-critical jobcards (priority P1)"""
    for jc in trainset.get("latest_jobcards", []):
        if jc.get("status") == "OPEN" and jc.get("priority") == "P1":
            return False
    return True


def check_cleaning_exclusive(all_trainsets):
    """No two trainsets can share same slot+bay"""
    slots = {}
    for t in all_trainsets:
        for c in t.get("scheduled_cleaning", []):
            key = (c.get("slot"), c.get("bay"))
            if key in slots:
                # Conflict found
                return False, f"Conflict: {slots[key]} and {t['trainset_id']} share cleaning slot {key}"
            slots[key] = t["trainset_id"]
    return True, None


def check_stabling_geometry(all_trainsets):
    """
    Enforce depot stabling constraints based on adjacency.
    Two trainsets in stabling must be in physically allowable bays adjacent or reachable.
    """
    # Example adjacency map; customize as per real depot layout
    adjacency_map = {
        "Bay-1": {"Bay-2", "Bay-3"},
        "Bay-2": {"Bay-1", "Bay-4"},
        "Bay-3": {"Bay-1", "Bay-5"},
        "Bay-4": {"Bay-2", "Bay-5"},
        "Bay-5": {"Bay-3", "Bay-4"},
        # Add other bays as needed
    }

    # Gather stabling bays by trainset
    stabling_positions = {}
    for t in all_trainsets:
        stabling = t.get("stabling_position")
        if stabling and stabling.get("bay"):
            stabling_positions[t["trainset_id"]] = stabling["bay"]

    trainsets = list(stabling_positions.keys())
    for i in range(len(trainsets) - 1):
        bay_current = stabling_positions[trainsets[i]]
        bay_next = stabling_positions[trainsets[i + 1]]
        allowed = adjacency_map.get(bay_current, set())
        if bay_next not in allowed:
            msg = f"Stabling violation: {trainsets[i]} in {bay_current} not adjacent to {trainsets[i + 1]} in {bay_next}"
            return False, msg
    return True, None


def check_branding(trainset, max_hours_pending=8):
    """Trainset branding must be up-to-date; hours_pending must be under max limit"""
    branding_recs = trainset.get("branding_commits", [])
    if not branding_recs:
        return False  # no branding data is a fail
    for b in branding_recs:
        if b.get("hours_pending", 0) > max_hours_pending:
            return False
    return True


def check_mileage(trainset, min_kms=1000):
    kms = trainset.get("cumulative_kms")
    if kms is None or kms < min_kms:
        return False
    return True

# ---------------------------
# Rule engine runner
# ---------------------------

def run_rules(trainsets, departure_ts=None):
    """Run all rules and return structured results"""
    if departure_ts is None:
        departure_ts = datetime.now()

    results = []

    # Per-trainset checks
    for t in trainsets:
        results.append({
            "trainset": t["trainset_id"],
            "rule": "CERTS_VALID",
            "ok": check_certs_valid(t, departure_ts)
        })
        results.append({
            "trainset": t["trainset_id"],
            "rule": "SAFETY_JOBCARDS_CLOSED",
            "ok": check_safety_jobcards(t)
        })
        results.append({
            "trainset": t["trainset_id"],
            "rule": "BRANDING_VALID",
            "ok": check_branding(t)
        })
        results.append({
            "trainset": t["trainset_id"],
            "rule": "MILEAGE_VALID",
            "ok": check_mileage(t)
        })

    # Global check (cleaning exclusivity)
    ok, msg = check_cleaning_exclusive(trainsets)
    results.append({
        "trainset": "ALL",
        "rule": "CLEANING_SLOT_EXCLUSIVE",
        "ok": ok,
        "msg": msg
    })

    # Global stabling geometry check
    ok, msg = check_stabling_geometry(trainsets)
    results.append({
        "trainset": "ALL",
        "rule": "STABLING_GEOMETRY",
        "ok": ok,
        "msg": msg
    })

    return results


# ---------------------------
# Example usage (demo run)
# ---------------------------

if __name__ == "__main__":
    trainsets = [
        {
            "trainset_id": "TS-01",
            "active_certificates": [
                {"cert_type": "rolling_stock", "valid_from": "2025-09-01 20:00:00", "valid_to": "2025-09-04 20:00:00", "status": "VALID"},
                {"cert_type": "signalling", "valid_from": "2025-09-02 20:00:00", "valid_to": "2025-09-04 20:00:00", "status": "VALID"},
                {"cert_type": "telecom", "valid_from": "2025-09-01 20:00:00", "valid_to": "2025-09-04 20:00:00", "status": "VALID"}
            ],
            "latest_jobcards": [
                {"id": "JC-1001", "status": "OPEN", "priority": "P1", "component": "Doors"},
                {"id": "JC-1002", "status": "CLOSED", "priority": "P2", "component": "Bogie"}
            ],
            "scheduled_cleaning": [
                {"slot": "00:30-02:30", "bay": "Bay-2"}
            ],
            "stabling_position": {"bay": "Bay-3"},
            "branding_commits": [
                {"brand": "Pepsi", "hours_pending": 7}
            ],
            "cumulative_kms": 123250.1
        },
        {
            "trainset_id": "TS-02",
            "active_certificates": [
                {"cert_type": "rolling_stock", "valid_from": "2025-09-01 20:00:00", "valid_to": "2025-09-04 20:00:00", "status": "VALID"},
                {"cert_type": "signalling", "valid_from": "2025-09-01 20:00:00", "valid_to": "2025-09-02 20:00:00", "status": "EXPIRED"},
                {"cert_type": "telecom", "valid_from": "2025-09-01 20:00:00", "valid_to": "2025-09-02 20:00:00", "status": "EXPIRED"}
            ],
            "latest_jobcards": [
                {"id": "JC-2001", "status": "CLOSED", "priority": "P1", "component": "Brakes"}
            ],
            "scheduled_cleaning": [
                {"slot": "00:30-02:30", "bay": "Bay-3"}
            ],
            "stabling_position": {"bay": "Bay-1"},
            "branding_commits": [
                {"brand": "Asian Paints", "hours_pending": 9}
            ],
            "cumulative_kms": 117342.4
        }
    ]

    results = run_rules(trainsets, departure_ts=datetime(2025,9,3,14,0,0))
    for r in results:
        print(r)
