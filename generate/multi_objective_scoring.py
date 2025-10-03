"""
Multi-Objective Scoring System for Fleet Management
Provides functions to score and rank trainsets based on multiple business objectives.
"""

import json
from datetime import datetime
from collections import defaultdict


def calculate_service_readiness_score(trainset):
    """
    Score for service readiness.
    Returns float between 0.0 and 1.0.
    """
    score = 0.0

    active_certs = trainset.get('active_certificates', [])
    required_certs = {'rolling_stock', 'signalling', 'telecom'}
    available_certs = {cert.get('cert_type') for cert in active_certs}
    cert_coverage = len(available_certs.intersection(required_certs)) / len(required_certs)
    score += 0.4 * cert_coverage

    min_days_to_expiry = float('inf')
    now = datetime.now()
    for cert in active_certs:
        expiry_str = cert.get('valid_to')
        if expiry_str:
            try:
                expiry = datetime.strptime(expiry_str, "%Y-%m-%d %H:%M:%S")
                days = (expiry - now).days
                min_days_to_expiry = min(min_days_to_expiry, days)
            except Exception:
                pass

    if min_days_to_expiry != float('inf'):
        time_score = min(1.0, min_days_to_expiry / 7.0)
        score += 0.3 * time_score

    jobcards = trainset.get('latest_jobcards', [])
    open_critical = sum(1 for jc in jobcards if jc.get('status') == 'OPEN' and jc.get('priority') in ['P1', 'P2'])
    total_jobcards = len(jobcards) if jobcards else 1
    jobcard_health = max(0.0, 1.0 - (open_critical / total_jobcards))
    score += 0.3 * jobcard_health

    return max(0.0, min(1.0, score))


def calculate_reliability_score(trainset):
    """
    Score for fleet reliability.
    Returns float between 0.0 and 1.0.
    """
    score = 0.0

    cumulative_kms = trainset.get('cumulative_kms', 0)
    if cumulative_kms:
        if 80000 <= cumulative_kms <= 150000:
            mileage_score = 1.0
        elif cumulative_kms < 80000:
            mileage_score = cumulative_kms / 80000
        else:
            mileage_score = max(0.0, 1.0 - ((cumulative_kms - 150000) / 50000))
        score += 0.5 * mileage_score

    last_mileage_ts = trainset.get('last_mileage_ts')
    if last_mileage_ts:
        try:
            last_reading = datetime.strptime(last_mileage_ts, "%Y-%m-%d %H:%M:%S")
            hours_since = (datetime.now() - last_reading).total_seconds() / 3600
            recency_score = max(0.0, 1.0 - (hours_since / 168))
            score += 0.3 * recency_score
        except Exception:
            pass

    jobcards = trainset.get('latest_jobcards', [])
    if jobcards:
        closed_ratio = sum(1 for jc in jobcards if jc.get('status') == 'CLOSED') / len(jobcards)
        score += 0.2 * closed_ratio
    else:
        score += 0.2

    return max(0.0, min(1.0, score))


def calculate_branding_score(trainset):
    """
    Score for branding commitments.
    Returns float between 0.0 and 1.0.
    """
    branding = trainset.get('branding_commits', [])
    if not branding:
        return 0.1  # Unbranded trains get low priority

    score = 0.0
    for brand in branding:
        hours_pending = brand.get('hours_pending', 0)
        if hours_pending > 0:
            brand_score = min(1.0, hours_pending / 10.0)
            score = max(score, brand_score)

    return max(0.0, min(1.0, score))


def calculate_operational_cost_score(trainset):
    """
    Score for operational cost.
    Returns float between 0.0 and 1.0.
    """
    score = 0.8  # Base score

    stabling = trainset.get('stabling_position')
    if stabling:
        path_cost = stabling.get('path_cost', 10)
        cost_score = max(0.0, 1.0 - (path_cost / 20.0))
        score = 0.5 * cost_score

    overrides = trainset.get('manual_overrides')
    if overrides and overrides.get('override_note', '').lower() != 'none':
        score += 0.3
    else:
        score += 0.5

    return max(0.0, min(1.0, score))


def calculate_flexibility_score(trainset):
    """
    Score for flexibility.
    Returns float between 0.0 and 1.0.
    """
    base_score = 0.7

    overrides = trainset.get('manual_overrides')
    if overrides and overrides.get('override_note', '').lower() == 'none':
        base_score += 0.2

    cleaning = trainset.get('scheduled_cleaning', [])
    if len(cleaning) > 1:
        base_score -= 0.1

    return max(0.0, min(1.0, base_score))


def calculate_multi_objective_score(trainset, weights):
    """
    Calculate weighted multi-objective score.
    Returns dict with total and breakdown.
    """
    service = calculate_service_readiness_score(trainset)
    reliability = calculate_reliability_score(trainset)
    branding = calculate_branding_score(trainset)
    cost = calculate_operational_cost_score(trainset)
    flexibility = calculate_flexibility_score(trainset)

    total_score = (
        weights.get('service_readiness', 0.35) * service +
        weights.get('fleet_reliability', 0.25) * reliability +
        weights.get('branding_exposure', 0.20) * branding +
        weights.get('operational_cost', 0.10) * cost +
        weights.get('flexibility_reserve', 0.10) * flexibility
    )

    return {
        'total_score': round(total_score, 3),
        'breakdown': {
            'service_readiness': round(service, 3),
            'fleet_reliability': round(reliability, 3),
            'branding_exposure': round(branding, 3),
            'operational_cost': round(cost, 3),
            'flexibility_reserve': round(flexibility, 3)
        }
    }


def rank_trainsets(trainsets, passed_trainset_ids, weights, rules_engine_func):
    """
    Rank passed trainsets by weighted multi-objective score.
    """
    scored_trainsets = []
    for ts in trainsets:
        if ts['trainset_id'] in passed_trainset_ids:
            score_data = calculate_multi_objective_score(ts, weights)
            scored_trainsets.append({
                'trainset_id': ts['trainset_id'],
                'score': score_data['total_score'],
                'score_breakdown': score_data['breakdown'],
                'trainset_data': ts
            })

    scored_trainsets.sort(key=lambda x: x['score'], reverse=True)
    return scored_trainsets


DEFAULT_WEIGHTS = {
    'service_readiness': 0.35,
    'fleet_reliability': 0.25,
    'branding_exposure': 0.20,
    'operational_cost': 0.10,
    'flexibility_reserve': 0.10
}


def validate_weights(weights):
    total = sum(weights.values())
    if not (0.95 <= total <= 1.05):
        return False, f"Weights sum to {total}, should be close to 1.0"
    return True, "OK"


if __name__ == "__main__":
    sample_trainset = {
        'trainset_id': 'TS-01',
        'active_certificates': [
            {'cert_type': 'rolling_stock', 'status': 'VALID', 'valid_to': '2025-09-20 12:00:00'},
            {'cert_type': 'signalling', 'status': 'VALID', 'valid_to': '2025-09-15 12:00:00'},
            {'cert_type': 'telecom', 'status': 'VALID', 'valid_to': '2025-09-25 12:00:00'}
        ],
        'latest_jobcards': [
            {'status': 'CLOSED', 'priority': 'P1'},
            {'status': 'OPEN', 'priority': 'P3'}
        ],
        'cumulative_kms': 125000,
        'last_mileage_ts': '2025-09-10 10:00:00',
        'branding_commits': [{'hours_pending': 8}],
        'stabling_position': {'path_cost': 10},
        'manual_overrides': {'override_note': 'None'},
        'scheduled_cleaning': []
    }

    result = calculate_multi_objective_score(sample_trainset, DEFAULT_WEIGHTS)
    print(f"Sample scoring result: {result}")
