import React from "react";

export default function QualityDashboard({
  alerts = [],
  rejects = [],
  canonical = [],
  fetchQualityData,
}) {
  return (
    <div className="simulator-container">
      <div className="simulator-header">
        <h2>🚨 Data Quality Monitoring Dashboard</h2>
        <p>Monitor data ingestion quality, validation alerts, and rejected records in real-time</p>
      </div>

      <div className="simulator-buttons" style={{ justifyContent: 'center', marginBottom: '30px' }}>
        <button onClick={fetchQualityData} className="simulator-btn simulator-btn-primary">
          🔄 Refresh Quality Data
        </button>
      </div>

      {/* Quality Statistics Cards */}
      <div className="simulator-layout" style={{ marginBottom: '40px' }}>
        <div className="simulator-panel impact-indicator impact-negative">
          <h4>🚨 Alerts</h4>
          <p style={{ fontSize: '2.5rem', fontWeight: 'bold', margin: '10px 0' }}>
            {alerts.length}
          </p>
          <p>Data quality warnings detected</p>
        </div>
        
        <div className="simulator-panel impact-indicator impact-negative">
          <h4>❌ Rejects</h4>
          <p style={{ fontSize: '2.5rem', fontWeight: 'bold', margin: '10px 0' }}>
            {rejects.length}
          </p>
          <p>Records failed validation</p>
        </div>
        
        <div className="simulator-panel impact-indicator impact-positive">
          <h4>✅ Trainsets</h4>
          <p style={{ fontSize: '2.5rem', fontWeight: 'bold', margin: '10px 0' }}>
            {canonical.length}
          </p>
          <p>Successfully processed records</p>
        </div>
      </div>

      {/* Quality Details Section */}
      <div className="simulator-layout">
        {/* Alerts Section */}
        <div className="simulator-panel">
          <h3>🚨 Data Quality Alerts</h3>
          {alerts.length > 0 ? (
            <div style={{ marginTop: '20px' }}>
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Source Table</th>
                    <th>Severity</th>
                    <th>Message</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.map((alert, index) => (
                    <tr
                      key={index}
                      className={alert.severity?.toLowerCase() === 'high' ? 'rule-fail' : 'rule-pass'}
                    >
                      <td>{alert.source_table}</td>
                      <td>
                        <span 
                          className={`rule-item ${
                            alert.severity?.toLowerCase() === 'high' ? 'rule-fail' : 
                            alert.severity?.toLowerCase() === 'medium' ? 'impact-neutral' : 'rule-pass'
                          }`}
                          style={{ 
                            padding: '4px 8px', 
                            borderRadius: '4px', 
                            fontSize: '12px',
                            border: 'none',
                            display: 'inline-block'
                          }}
                        >
                          {alert.severity}
                        </span>
                      </td>
                      <td>{alert.message}</td>
                      <td>{new Date(alert.created_ts).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="simulator-placeholder" style={{ padding: '40px' }}>
              <h3>✅ No Quality Alerts</h3>
              <p>All data quality checks are passing</p>
            </div>
          )}
        </div>

        {/* Rejects Section */}
        <div className="simulator-panel">
          <h3>❌ Rejected Records</h3>
          {rejects.length > 0 ? (
            <div style={{ marginTop: '20px' }}>
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Source Table</th>
                    <th>Rejection Reason</th>
                    <th>Timestamp</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rejects.map((reject, index) => (
                    <tr key={index}>
                      <td>{reject.source_table}</td>
                      <td>
                        <span className="text-danger" style={{ fontSize: '13px' }}>
                          {reject.reason}
                        </span>
                      </td>
                      <td>{new Date(reject.created_ts).toLocaleString()}</td>
                      <td>
                        <button
                          className="simulator-btn simulator-btn-secondary"
                          style={{ 
                            padding: '6px 12px', 
                            fontSize: '12px',
                            minHeight: 'auto'
                          }}
                          onClick={() => {
                            console.log("Reject details:", reject);
                            alert(`Reject Details:\n\nSource: ${reject.source_table}\nReason: ${reject.reason}\nPK Values: ${reject.pk_vals}\nRaw Data: ${JSON.stringify(reject.raw_row, null, 2)}`);
                          }}
                        >
                          📋 View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="simulator-placeholder" style={{ padding: '40px' }}>
              <h3>✅ No Rejected Records</h3>
              <p>All records passed validation successfully</p>
            </div>
          )}
        </div>
      </div>

      {/* Summary Statistics */}
      {(alerts.length > 0 || rejects.length > 0) && (
        <div className="simulator-panel" style={{ marginTop: '30px' }}>
          <h3>📊 Quality Summary</h3>
          <div style={{ display: 'flex', gap: '20px', marginTop: '20px' }}>
            <div className="rule-item rule-fail" style={{ flex: 1, textAlign: 'center' }}>
              <strong>Issues Found</strong>
              <br />
              <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                {alerts.length + rejects.length}
              </span>
            </div>
            <div className="rule-item rule-pass" style={{ flex: 1, textAlign: 'center' }}>
              <strong>Success Rate</strong>
              <br />
              <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                {canonical.length > 0 ? 
                  Math.round((canonical.length / (canonical.length + rejects.length)) * 100) : 0}%
              </span>
            </div>
            <div className="rule-item impact-neutral" style={{ flex: 1, textAlign: 'center' }}>
              <strong>Total Processed</strong>
              <br />
              <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                {canonical.length + rejects.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
