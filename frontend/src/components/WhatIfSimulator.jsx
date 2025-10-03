import React, { useState, useEffect } from "react";

const ENDPOINT = "http://localhost:5000";

export default function WhatIfSimulator() {
    const [canonical, setCanonical] = useState([]);
    const [selectedTrainset, setSelectedTrainset] = useState("");
    const [scenarioChanges, setScenarioChanges] = useState({});
    const [simulationResult, setSimulationResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Fetch canonical data on component mount
    useEffect(() => {
        fetchCanonicalData();
    }, []);

    const fetchCanonicalData = async () => {
        try {
            const res = await fetch(`${ENDPOINT}/canonical`);
            const data = await res.json();
            setCanonical(data);
            if (data.length > 0) {
                setSelectedTrainset(data[0].trainset_id);
            }
        } catch (err) {
            setError("Failed to load trainset data");
        }
    };

    const runSimulation = async () => {
        if (!selectedTrainset) {
            setError("Please select a trainset");
            return;
        }

        if (Object.keys(scenarioChanges).length === 0) {
            setError("Please make at least one scenario change");
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const response = await fetch(`${ENDPOINT}/simulate`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    trainset_id: selectedTrainset,
                    scenario_changes: scenarioChanges,
                }),
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const result = await response.json();
            setSimulationResult(result.simulation);
        } catch (err) {
            setError(`Simulation failed: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const clearSimulation = () => {
        setSimulationResult(null);
        setScenarioChanges({});
        setError(null);
    };

    const selectedTrainsetData = canonical.find(t => t.trainset_id === selectedTrainset);

    if (loading && !simulationResult) {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <div className="loading-text">Loading trainset data...</div>
            </div>
        );
    }

    return (
        <div className="simulator-content">
            {/* Header Section */}
            <div className="simulator-header">
                <h2 className="simulator-title">🔮 What-If Scenario Simulator</h2>
                <p className="simulator-subtitle">
                    Test hypothetical changes to trainset parameters and see their impact on readiness scores and rule compliance.
                </p>
            </div>

            {/* Error Display */}
            {error && (
                <div className="error-container">
                    <div className="error-icon">❌</div>
                    <div className="error-message">{error}</div>
                    <button className="btn btn-primary" onClick={() => setError(null)}>
                        Dismiss
                    </button>
                </div>
            )}

            {/* Main Content Grid */}
            <div className="simulator-grid">
                {/* Left Panel - Scenario Setup */}
                <div className="scenario-panel">
                    <div className="panel-header">
                        <h3 className="panel-title">📝 Scenario Configuration</h3>
                        <p className="panel-description">
                            Select a trainset and modify parameters to create your simulation scenario.
                        </p>
                    </div>
                    
                    {/* Trainset Selection */}
                    <div className="control-group">
                        <label className="control-label">
                            Select Trainset for Simulation
                            <span className="required-indicator">*</span>
                        </label>
                        <select 
                            value={selectedTrainset} 
                            onChange={(e) => setSelectedTrainset(e.target.value)}
                            className="form-select"
                        >
                            <option value="">Choose a trainset...</option>
                            {canonical.map(t => (
                                <option key={t.trainset_id} value={t.trainset_id}>
                                    {t.trainset_id} - Score: {t.score_breakdown?.total_score || "N/A"}
                                </option>
                            ))}
                        </select>
                        {selectedTrainsetData && (
                            <div className="trainset-info">
                                <div className="info-badge">
                                    Current Score: <span className="score-value">{selectedTrainsetData.score_breakdown?.total_score || "N/A"}</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Scenario Inputs */}
                    {selectedTrainsetData && (
                        <ScenarioInputs 
                            trainsetData={selectedTrainsetData}
                            scenarioChanges={scenarioChanges}
                            setScenarioChanges={setScenarioChanges}
                        />
                    )}

                    {/* Action Buttons */}
                    <div className="panel-actions">
                        <button 
                            onClick={runSimulation} 
                            disabled={loading || !selectedTrainset}
                            className={`btn btn-primary ${loading ? 'loading' : ''}`}
                        >
                            {loading ? (
                                <>
                                    <span className="btn-spinner"></span>
                                    Simulating...
                                </>
                            ) : (
                                <>
                                    <span className="btn-icon">▶️</span>
                                    Run Simulation
                                </>
                            )}
                        </button>
                        <button 
                            onClick={clearSimulation}
                            className="btn btn-secondary"
                            disabled={loading}
                        >
                            <span className="btn-icon">🗑️</span>
                            Clear All
                        </button>
                    </div>
                </div>

                {/* Right Panel - Results */}
                <div className="results-panel">
                    {simulationResult ? (
                        <SimulationResults result={simulationResult} />
                    ) : (
                        <div className="empty-results">
                            <div className="empty-icon">📊</div>
                            <div className="empty-title">Simulation Results</div>
                            <div className="empty-description">
                                Configure your scenario parameters and click "Run Simulation" to see the impact analysis.
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// Component for scenario input controls
function ScenarioInputs({ trainsetData, scenarioChanges, setScenarioChanges }) {
    const updateScenarioChange = (field, value) => {
        setScenarioChanges(prev => ({
            ...prev,
            [field]: value
        }));
    };

    return (
        <div className="scenario-inputs">
            <div className="inputs-header">
                <h4 className="inputs-title">🎛️ Parameter Modifications</h4>
                <p className="inputs-description">
                    Adjust the parameters below to create your simulation scenario.
                </p>
            </div>
            
            {/* Manual Override */}
            <div className="input-section">
                <div className="control-group">
                    <label className="control-label">Manual Override Status</label>
                    <select
                        onChange={(e) => updateScenarioChange("manual_overrides", { override_note: e.target.value })}
                        className="form-select"
                    >
                        <option value="">
                            Keep current: {trainsetData.manual_overrides?.override_note || "None"}
                        </option>
                        <option value="Hold for telecom clearance">🔒 Hold for telecom clearance</option>
                        <option value="Ready for service">✅ Ready for service</option>
                        <option value="Maintenance priority">🔧 Maintenance priority</option>
                        <option value="None">❌ None</option>
                    </select>
                </div>
            </div>

            {/* Jobcard Status Changes */}
            <div className="input-section">
                <div className="section-header">
                    <h5 className="section-title">🔧 Jobcard Status Changes</h5>
                    <p className="section-description">Modify individual jobcard statuses and priorities</p>
                </div>
                
                <div className="jobcards-grid">
                    {trainsetData.latest_jobcards?.map(jc => (
                        <div key={jc.jobcard_id} className="jobcard-item">
                            <div className="jobcard-header">
                                <span className="jobcard-id">{jc.jobcard_id}</span>
                                <span className="jobcard-component">{jc.component}</span>
                            </div>
                            <div className="jobcard-current">
                                <span className={`status-badge ${jc.status?.toLowerCase()}`}>
                                    {jc.status}
                                </span>
                                <span className={`priority-badge ${jc.priority?.toLowerCase()}`}>
                                    {jc.priority}
                                </span>
                            </div>
                            <select
                                onChange={(e) => {
                                    const [status, priority] = e.target.value.split('|');
                                    if (status && priority) {
                                        const updatedJobcards = scenarioChanges.latest_jobcards || [];
                                        const existingIndex = updatedJobcards.findIndex(j => j.jobcard_id === jc.jobcard_id);
                                        
                                        const newJobcard = {
                                            jobcard_id: jc.jobcard_id,
                                            status: status,
                                            priority: priority,
                                            component: jc.component
                                        };

                                        if (existingIndex >= 0) {
                                            updatedJobcards[existingIndex] = newJobcard;
                                        } else {
                                            updatedJobcards.push(newJobcard);
                                        }
                                        
                                        updateScenarioChange("latest_jobcards", updatedJobcards);
                                    }
                                }}
                                className="form-select jobcard-select"
                            >
                                <option value="">Keep current</option>
                                <option value="OPEN|P1">🔴 OPEN - P1 (Critical)</option>
                                <option value="OPEN|P2">🟡 OPEN - P2 (High)</option>
                                <option value="OPEN|P3">🟢 OPEN - P3 (Medium)</option>
                                <option value="CLOSED|P1">✅ CLOSED - P1</option>
                                <option value="CLOSED|P2">✅ CLOSED - P2</option>
                                <option value="CLOSED|P3">✅ CLOSED - P3</option>
                            </select>
                        </div>
                    ))}
                </div>
            </div>

            {/* Numeric Parameters */}
            <div className="input-section">
                <div className="section-header">
                    <h5 className="section-title">📊 Numeric Parameters</h5>
                    <p className="section-description">Adjust operational metrics and values</p>
                </div>

                <div className="numeric-grid">
                    {/* Branding Hours */}
                    <div className="control-group">
                        <label className="control-label">Branding Hours Pending</label>
                        <div className="input-with-current">
                            <input
                                type="number"
                                min="0"
                                max="1000"
                                placeholder={`Current: ${trainsetData.branding_commits?.[0]?.hours_pending || 0}`}
                                onChange={(e) => {
                                    if (e.target.value) {
                                        updateScenarioChange("branding_commits", [
                                            { 
                                                brand: trainsetData.branding_commits?.[0]?.brand || "Unknown", 
                                                hours_pending: parseInt(e.target.value) 
                                            }
                                        ]);
                                    }
                                }}
                                className="form-input"
                            />
                            <div className="current-value">
                                Current: {trainsetData.branding_commits?.[0]?.hours_pending || 0} hrs
                            </div>
                        </div>
                    </div>

                    {/* Cumulative KMs */}
                    <div className="control-group">
                        <label className="control-label">Cumulative Kilometers</label>
                        <div className="input-with-current">
                            <input
                                type="number"
                                min="0"
                                step="0.1"
                                placeholder={`Current: ${trainsetData.cumulative_kms || 0}`}
                                onChange={(e) => {
                                    if (e.target.value) {
                                        updateScenarioChange("cumulative_kms", parseFloat(e.target.value));
                                    }
                                }}
                                className="form-input"
                            />
                            <div className="current-value">
                                Current: {trainsetData.cumulative_kms || 0} km
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Changes Summary */}
            {Object.keys(scenarioChanges).length > 0 && (
                <div className="changes-summary">
                    <h5 className="summary-title">📝 Planned Changes</h5>
                    <div className="changes-list">
                        {Object.entries(scenarioChanges).map(([key, value]) => (
                            <div key={key} className="change-item">
                                <span className="change-field">{key.replace('_', ' ')}</span>
                                <span className="change-arrow">→</span>
                                <span className="change-value">
                                    {typeof value === 'object' ? JSON.stringify(value) : value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

// Component for displaying simulation results
function SimulationResults({ result }) {
    const comparison = result.comparison;
    const baseline = result.baseline;
    const simulated = result.simulated;

    const getImpactClass = (impact) => {
        switch(impact) {
            case 'positive': return 'impact-positive';
            case 'negative': return 'impact-negative';
            default: return 'impact-neutral';
        }
    };

    return (
        <div className="simulation-results">
            <div className="results-header">
                <h3 className="results-title">📊 Simulation Analysis</h3>
                <div className="results-meta">
                    <span className="meta-item">
                        🕐 {new Date().toLocaleTimeString()}
                    </span>
                </div>
            </div>
            
            {/* Overall Impact */}
            <div className={`impact-summary ${getImpactClass(comparison.overall_impact)}`}>
                <div className="impact-header">
                    <div className="impact-icon">
                        {comparison.overall_impact === 'positive' ? '✅' : 
                         comparison.overall_impact === 'negative' ? '❌' : '⚪'}
                    </div>
                    <div className="impact-content">
                        <h4 className="impact-title">
                            Overall Impact: {comparison.overall_impact.toUpperCase()}
                        </h4>
                        <div className="impact-details">
                            <div className="impact-metric">
                                <span className="metric-label">Score Change:</span>
                                <span className="metric-value">
                                    {comparison.score_change > 0 ? '+' : ''}{comparison.score_change}
                                    ({comparison.score_change_percent > 0 ? '+' : ''}{comparison.score_change_percent}%)
                                </span>
                            </div>
                            <div className="impact-metric">
                                <span className="metric-label">Rule Improvement:</span>
                                <span className="metric-value">
                                    {comparison.rule_improvement} fewer failures
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Score Comparison Table */}
            <div className="comparison-section">
                <h4 className="section-title">🎯 Score Breakdown Comparison</h4>
                <div className="table-container">
                    <table className="data-table comparison-table">
                        <thead>
                            <tr>
                                <th className="metric-column">Metric</th>
                                <th className="value-column">Baseline</th>
                                <th className="value-column">Simulated</th>
                                <th className="change-column">Change</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="total-row">
                                <td className="metric-cell">
                                    <span className="metric-name">Total Score</span>
                                </td>
                                <td className="value-cell">
                                    <span className="score-value">{baseline.scores.total_score}</span>
                                </td>
                                <td className="value-cell">
                                    <span className="score-value">{simulated.scores.total_score}</span>
                                </td>
                                <td className="change-cell">
                                    <span className={`change-value ${comparison.score_change > 0 ? 'positive' : comparison.score_change < 0 ? 'negative' : 'neutral'}`}>
                                        {comparison.score_change > 0 ? '+' : ''}{comparison.score_change}
                                    </span>
                                </td>
                            </tr>
                            {Object.keys(baseline.scores.breakdown).map(metric => {
                                const baseVal = baseline.scores.breakdown[metric];
                                const simVal = simulated.scores.breakdown[metric];
                                const change = simVal - baseVal;
                                return (
                                    <tr key={metric}>
                                        <td className="metric-cell">
                                            <span className="metric-name">
                                                {metric.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                            </span>
                                        </td>
                                        <td className="value-cell">
                                            <span className="score-value">{baseVal}</span>
                                        </td>
                                        <td className="value-cell">
                                            <span className="score-value">{simVal}</span>
                                        </td>
                                        <td className="change-cell">
                                            <span className={`change-value ${change > 0 ? 'positive' : change < 0 ? 'negative' : 'neutral'}`}>
                                                {change > 0 ? '+' : ''}{change.toFixed(3)}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Rules Comparison */}
            <div className="rules-section">
                <h4 className="section-title">📋 Rules Compliance Comparison</h4>
                <div className="rules-grid">
                    <div className="rules-column">
                        <h5 className="column-title">Baseline Rules</h5>
                        <div className="rules-list">
                            {baseline.rules.map((rule, idx) => (
                                <div key={idx} className={`rule-item ${rule.ok ? 'pass' : 'fail'}`}>
                                    <span className="rule-status">
                                        {rule.ok ? '✅' : '❌'}
                                    </span>
                                    <span className="rule-text">{rule.rule}</span>
                                    {rule.msg && (
                                        <span className="rule-message">{rule.msg}</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="rules-column">
                        <h5 className="column-title">Simulated Rules</h5>
                        <div className="rules-list">
                            {simulated.rules.map((rule, idx) => (
                                <div key={idx} className={`rule-item ${rule.ok ? 'pass' : 'fail'}`}>
                                    <span className="rule-status">
                                        {rule.ok ? '✅' : '❌'}
                                    </span>
                                    <span className="rule-text">{rule.rule}</span>
                                    {rule.msg && (
                                        <span className="rule-message">{rule.msg}</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
