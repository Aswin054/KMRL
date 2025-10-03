import React, { useState } from "react";

export default function HarmonizedDataTable({ canonical }) {
  const [activeHarmonizedTab, setActiveHarmonizedTab] = useState('communications');

  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }

  // Filter trainsets that have harmonized data
  const trainsets_with_harmonized = canonical.filter(row => 
    row.harmonized_data && 
    typeof row.harmonized_data === 'object' &&
    (
      (row.harmonized_data.communications && row.harmonized_data.communications.recent_messages && row.harmonized_data.communications.recent_messages.length > 0) ||
      (row.harmonized_data.incidents && row.harmonized_data.incidents.active_incidents && row.harmonized_data.incidents.active_incidents.length > 0) ||
      (row.harmonized_data.overrides && row.harmonized_data.overrides.active_overrides && row.harmonized_data.overrides.active_overrides.length > 0)
    )
  );

  if (trainsets_with_harmonized.length === 0) {
    return (
      <div className="harmonized-no-data">
        <p className="no-data">No harmonized data available.</p>
        <p className="help-text">Use the Data Harmonization tab to process WhatsApp chats, manual overrides, or departmental files.</p>
      </div>
    );
  }

  const renderCommunicationsTable = () => (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Sender</th>
          <th>Message Content</th>
          <th>Message Type</th>
          <th>Timestamp</th>
        </tr>
      </thead>
      <tbody>
        {trainsets_with_harmonized.map(row => {
          const comms = row.harmonized_data?.communications?.recent_messages || [];
          return comms.map((comm, index) => (
            <tr key={`${row.trainset_id}-comm-${index}`}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{comm.sender || "N/A"}</td>
              <td className="content-cell" title={comm.content}>
                {comm.content ? comm.content.substring(0, 80) + (comm.content.length > 80 ? '...' : '') : "N/A"}
              </td>
              <td>
                <span className={`message-type ${comm.message_type || 'communication'}`}>
                  {comm.message_type || "communication"}
                </span>
              </td>
              <td>{comm.timestamp ? new Date(comm.timestamp).toLocaleString() : "N/A"}</td>
            </tr>
          ));
        })}
      </tbody>
    </table>
  );

  const renderIncidentsTable = () => (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Reporter</th>
          <th>Description</th>
          <th>Priority</th>
          <th>Status</th>
          <th>Timestamp</th>
        </tr>
      </thead>
      <tbody>
        {trainsets_with_harmonized.map(row => {
          const incidents = row.harmonized_data?.incidents?.active_incidents || [];
          return incidents.map((incident, index) => (
            <tr key={`${row.trainset_id}-incident-${index}`}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{incident.reporter || "N/A"}</td>
              <td className="content-cell" title={incident.description}>
                {incident.description ? incident.description.substring(0, 80) + (incident.description.length > 80 ? '...' : '') : "N/A"}
              </td>
              <td>
                <span className={`priority-badge priority-${incident.priority || 'medium'}`}>
                  {incident.priority || "medium"}
                </span>
              </td>
              <td>
                <span className={`status-badge status-${incident.status || 'open'}`}>
                  {incident.status || "open"}
                </span>
              </td>
              <td>{incident.timestamp ? new Date(incident.timestamp).toLocaleString() : "N/A"}</td>
            </tr>
          ));
        })}
      </tbody>
    </table>
  );

  const renderOverridesTable = () => (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Override Type</th>
          <th>Reason</th>
          <th>Authorized By</th>
          <th>Expiry</th>
          <th>Timestamp</th>
        </tr>
      </thead>
      <tbody>
        {trainsets_with_harmonized.map(row => {
          const overrides = row.harmonized_data?.overrides?.active_overrides || [];
          return overrides.map((override, index) => (
            <tr key={`${row.trainset_id}-override-${index}`}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>
                <span className={`override-type ${override.override_type || 'general'}`}>
                  {override.override_type || "general"}
                </span>
              </td>
              <td className="content-cell" title={override.reason}>
                {override.reason ? override.reason.substring(0, 60) + (override.reason.length > 60 ? '...' : '') : "N/A"}
              </td>
              <td>{override.authorized_by || "N/A"}</td>
              <td>
                {override.expiry ? new Date(override.expiry).toLocaleString() : "No expiry"}
              </td>
              <td>{override.timestamp ? new Date(override.timestamp).toLocaleString() : "N/A"}</td>
            </tr>
          ));
        })}
      </tbody>
    </table>
  );

  const getSummaryStats = () => {
    let totalComms = 0;
    let totalIncidents = 0;
    let totalOverrides = 0;

    trainsets_with_harmonized.forEach(row => {
      const hd = row.harmonized_data;
      totalComms += hd?.communications?.total_count || 0;
      totalIncidents += hd?.incidents?.open_count || 0;
      totalOverrides += hd?.overrides?.override_count || 0;
    });

    return { totalComms, totalIncidents, totalOverrides };
  };

  const stats = getSummaryStats();

  return (
    <div className="harmonized-data-container">
      {/* Summary Cards */}
      <div className="harmonized-summary">
        <div className="summary-card">
          <div className="summary-number">{stats.totalComms}</div>
          <div className="summary-label">Communications</div>
        </div>
        <div className="summary-card">
          <div className="summary-number">{stats.totalIncidents}</div>
          <div className="summary-label">Active Incidents</div>
        </div>
        <div className="summary-card">
          <div className="summary-number">{stats.totalOverrides}</div>
          <div className="summary-label">Active Overrides</div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="harmonized-tabs">
        <button 
          className={`harmonized-tab-btn ${activeHarmonizedTab === 'communications' ? 'active' : ''}`}
          onClick={() => setActiveHarmonizedTab('communications')}
        >
          💬 Communications ({stats.totalComms})
        </button>
        <button 
          className={`harmonized-tab-btn ${activeHarmonizedTab === 'incidents' ? 'active' : ''}`}
          onClick={() => setActiveHarmonizedTab('incidents')}
        >
          🚨 Incidents ({stats.totalIncidents})
        </button>
        <button 
          className={`harmonized-tab-btn ${activeHarmonizedTab === 'overrides' ? 'active' : ''}`}
          onClick={() => setActiveHarmonizedTab('overrides')}
        >
          ⚙️ Overrides ({stats.totalOverrides})
        </button>
      </div>

      {/* Table Content */}
      <div className="harmonized-table-content">
        {activeHarmonizedTab === 'communications' && renderCommunicationsTable()}
        {activeHarmonizedTab === 'incidents' && renderIncidentsTable()}
        {activeHarmonizedTab === 'overrides' && renderOverridesTable()}
      </div>
    </div>
  );
}
