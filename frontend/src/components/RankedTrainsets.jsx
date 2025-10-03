import React, { useEffect, useState } from "react";
import axios from "axios";

export default function RankedTrainsets() {
  const [rankedTrainsets, setRankedTrainsets] = useState([]);
  const [weights, setWeights] = useState({
    service_weight: 0.35,
    reliability_weight: 0.25,
    branding_weight: 0.20,
    cost_weight: 0.10,
    flexibility_weight: 0.10
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Normalize weights so they sum to 1.0 before sending to backend
  const normalizeWeights = (w) => {
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    if (total === 0) return w; // avoid division by zero
    const normalized = {};
    Object.entries(w).forEach(([k, v]) => {
      normalized[k] = v / total;
    });
    return normalized;
  };

  // Fetch rankings from backend using normalized weights
  const fetchRankings = async () => {
    setLoading(true);
    setError(null);
    try {
      const normalized = normalizeWeights(weights);
      const params = new URLSearchParams({
        service_weight: normalized.service_weight,
        reliability_weight: normalized.reliability_weight,
        branding_weight: normalized.branding_weight,
        cost_weight: normalized.cost_weight,
        flexibility_weight: normalized.flexibility_weight,
      }).toString();

      const response = await axios.get(`http://localhost:5000/rules/ranked?${params}`);
      setRankedTrainsets(response.data.rankedTrainsets || response.data.ranked_trainsets || []);
    } catch (err) {
      console.error("Failed to load ranked trainsets:", err);
      if (err.response) {
        console.error("Response data:", err.response.data);
      }
      setError("Failed to load ranked trainsets.");
      setRankedTrainsets([]); // Clear previous data on error
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRankings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleWeightChange = (key, value) => {
    setWeights((prev) => {
      const updated = { ...prev, [key]: parseFloat(value) };
      return updated;
    });
  };

  // Format weight key for display
  const formatWeightLabel = (key) => {
    return key
      .replace("_weight", "")
      .replace("_", " ")
      .split(" ")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Get rank badge class based on position
  const getRankClass = (index) => {
    if (index === 0) return "rank-badge rank-1";
    if (index === 1) return "rank-badge rank-2"; 
    if (index === 2) return "rank-badge rank-3";
    return "rank-badge";
  };

  // Loading state
  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <div className="loading-text">Loading ranked trainsets...</div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="error-container">
        <div className="error-icon">⚠️</div>
        <div className="error-message">{error}</div>
        <button className="btn btn-primary" onClick={fetchRankings}>
          🔄 Retry Loading
        </button>
      </div>
    );
  }

  return (
    <div className="ranking-content">
      {/* Header Section */}
      <div className="ranking-header">
        <h2 className="ranking-title">🏆 Trainset Performance Rankings</h2>
        <p className="ranking-subtitle">
          Adjust the weight parameters below to customize ranking criteria and see real-time updates.
        </p>
      </div>

      {/* Weights Panel */}
      <div className="weights-panel">
        <div className="panel-header">
          <h3 className="panel-title">Ranking Weight Configuration</h3>
          <p className="panel-description">
            Fine-tune the importance of each performance metric in the overall ranking calculation.
          </p>
        </div>
        
        <div className="weights-grid">
          {Object.entries(weights).map(([key, value]) => (
            <div key={key} className="weight-control">
              <label className="weight-label">
                {formatWeightLabel(key)}
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={value}
                className="weight-slider"
                onChange={(e) => handleWeightChange(key, e.target.value)}
              />
              <div className="weight-value">
                {(value * 100).toFixed(0)}%
              </div>
              <div className="weight-display">
                {value.toFixed(3)}
              </div>
            </div>
          ))}
        </div>

        <div className="panel-actions">
          <button className="btn btn-primary" onClick={fetchRankings}>
            🔄 Recalculate Rankings
          </button>
          <button 
            className="btn btn-secondary" 
            onClick={() => setWeights({
              service_weight: 0.35,
              reliability_weight: 0.25,
              branding_weight: 0.20,
              cost_weight: 0.10,
              flexibility_weight: 0.10
            })}
          >
            🔄 Reset to Defaults
          </button>
        </div>

        {/* Weight Summary */}
        <div className="weight-summary">
          <div className="summary-item">
            <span className="summary-label">Total Weight:</span>
            <span className="summary-value">
              {Object.values(weights).reduce((a, b) => a + b, 0).toFixed(3)}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Normalized:</span>
            <span className="summary-value">
              {Object.values(weights).reduce((a, b) => a + b, 0) === 1.0 ? "✅ Perfect" : "⚠️ Will be normalized"}
            </span>
          </div>
        </div>
      </div>

      {/* Results Section */}
      {rankedTrainsets.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🏆</div>
          <div className="empty-title">No Ranked Trainsets Available</div>
          <div className="empty-description">
            No trainsets found that passed all validation rules. Check your data quality or adjust the rule criteria.
          </div>
          <button className="btn btn-primary" onClick={fetchRankings}>
            🔄 Refresh Rankings
          </button>
        </div>
      ) : (
        <div className="table-container">
          <div className="table-header">
            <h3 className="table-title">Performance Rankings Results</h3>
            <div className="table-meta">
              <span className="meta-item">
                📊 {rankedTrainsets.length} trainsets ranked
              </span>
              <span className="meta-item">
                🕐 Last updated: {new Date().toLocaleTimeString()}
              </span>
            </div>
          </div>
          
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="rank-column">Rank</th>
                  <th className="trainset-column">Trainset ID</th>
                  <th className="score-column">Total Score</th>
                  <th className="metric-column">Service</th>
                  <th className="metric-column">Reliability</th>
                  <th className="metric-column">Branding</th>
                  <th className="metric-column">Cost</th>
                  <th className="metric-column">Flexibility</th>
                </tr>
              </thead>
              <tbody>
                {rankedTrainsets.map((item, index) => (
                  <tr key={item.trainset_id} className={`ranking-row ${index < 3 ? 'top-performer' : ''}`}>
                    <td className="rank-cell">
                      <span className={getRankClass(index)}>
                        #{index + 1}
                      </span>
                      {index === 0 && <span className="trophy-icon">🥇</span>}
                      {index === 1 && <span className="trophy-icon">🥈</span>}
                      {index === 2 && <span className="trophy-icon">🥉</span>}
                    </td>
                    <td className="trainset-cell">
                      <span className="trainset-id">{item.trainset_id}</span>
                    </td>
                    <td className="score-cell">
                      <div className="score-container">
                        <span className="total-score">{item.score.toFixed(3)}</span>
                        <div className="score-bar">
                          <div 
                            className="score-fill" 
                            style={{ width: `${(item.score * 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="metric-cell">
                      <span className="metric-value">
                        {item.score_breakdown.service_readiness.toFixed(3)}
                      </span>
                    </td>
                    <td className="metric-cell">
                      <span className="metric-value">
                        {item.score_breakdown.fleet_reliability.toFixed(3)}
                      </span>
                    </td>
                    <td className="metric-cell">
                      <span className="metric-value">
                        {item.score_breakdown.branding_exposure.toFixed(3)}
                      </span>
                    </td>
                    <td className="metric-cell">
                      <span className="metric-value">
                        {item.score_breakdown.operational_cost.toFixed(3)}
                      </span>
                    </td>
                    <td className="metric-cell">
                      <span className="metric-value">
                        {item.score_breakdown.flexibility_reserve.toFixed(3)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Performance Insights */}
          <div className="performance-insights">
            <div className="insight-card">
              <h4 className="insight-title">🎯 Top Performer</h4>
              <div className="insight-content">
                <span className="insight-trainset">{rankedTrainsets[0]?.trainset_id}</span>
                <span className="insight-score">Score: {rankedTrainsets[0]?.score.toFixed(3)}</span>
              </div>
            </div>
            
            <div className="insight-card">
              <h4 className="insight-title">📈 Average Score</h4>
              <div className="insight-content">
                <span className="insight-value">
                  {(rankedTrainsets.reduce((sum, item) => sum + item.score, 0) / rankedTrainsets.length).toFixed(3)}
                </span>
              </div>
            </div>

            <div className="insight-card">
              <h4 className="insight-title">🔄 Last Updated</h4>
              <div className="insight-content">
                <span className="insight-time">
                  {new Date().toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
