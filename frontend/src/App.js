import React, { useState } from "react";
import axios from "axios";
import "./App.css";
import UploadPanel from "./components/UploadPanel";
import SectionTabs from "./components/SectionTabs";
import DataSection from "./components/DataSection";
import QualityDashboard from "./components/QualityDashboard";
import RulesChecks from "./components/RulesChecks";
import RankedTrainsets from "./components/RankedTrainsets";
import DataHarmonization from "./components/DataHarmonization";
import WhatIfSimulator from "./components/WhatIfSimulator";

import usePolling from "./utils/usePolling";
import useRules from "./hooks/useRulesChecks";

const ENDPOINT = "http://localhost:5000";
const KEYS = [
  "jobcards",
  "certificates",
  "mileage",
  "cleaning",
  "branding",
  "stabling",
  "overrides",
];

const TABS = { 
  DATA: "data", 
  QUALITY: "quality", 
  RULES: "rules", 
  RANKED: "ranked",
  HARMONIZATION: "harmonization",
  SIMULATOR: "simulator"
};

function App() {
  const [files, setFiles] = useState({});
  const [message, setMessage] = useState(null);
  const [activeSection, setActiveSection] = useState("jobcards");
  const [activeTab, setActiveTab] = useState(TABS.DATA);

  const { data: canonical, loading: loadingCanon, error: canonError } = usePolling(
    `${ENDPOINT}/canonical`,
    10000
  );

  const { data: alerts } = usePolling(`${ENDPOINT}/quality/alerts`, 15000);
  const { data: rejects } = usePolling(`${ENDPOINT}/quality/rejects`, 15000);

  const { rules, loading: rulesLoading, error: rulesError } = useRules(15000);

  function handleFileChange(e, key) {
    const f = e.target.files[0];
    if (f instanceof Blob) {
      setFiles((prev) => ({ ...prev, [key]: f }));
    }
  }

  async function handleUpload() {
    const form = new FormData();
    KEYS.forEach((k) => {
      const file = files[k];
      if (file instanceof Blob) form.append(k, file, `${k}.csv`);
    });

    setMessage("📤 Uploading...");
    try {
      await axios.post(`${ENDPOINT}/upload`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMessage("✅ Upload complete. Snapshot created!");
    } catch (err) {
      setMessage("❌ Upload error: " + (err.response?.data || err.message));
    }
  }

  function downloadCSV() {
    window.location = `${ENDPOINT}/download`;
  }

  const refreshCanonicalData = () => {
    setMessage("🔄 Refreshing canonical data...");
    setTimeout(() => {
      setMessage("✅ Data refreshed!");
    }, 2000);
  };

  // Status message component
  const StatusMessage = ({ message }) => {
    if (!message) return null;
    
    let messageClass = "status-message";
    if (message.includes("✅")) messageClass += " success";
    else if (message.includes("❌")) messageClass += " error";
    else if (message.includes("📤") || message.includes("🔄")) messageClass += " warning";
    
    return <div className={messageClass}>{message}</div>;
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="header-content">
          <a href="#" className="logo">
            <div className="logo-icon">🚇</div>
            KMRL – Canonical Snapshot Builder
          </a>
          <div className="header-actions">
            <button className="btn btn-outline" onClick={downloadCSV}>
              📥 Download CSV
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="container">
        {/* Navigation Tabs */}
        <div className="section-tabs">
          <div className="tabs-container">
            <button
              className={`tab-item ${activeTab === TABS.DATA ? 'active' : ''}`}
              onClick={() => setActiveTab(TABS.DATA)}
            >
              <span className="tab-icon">📊</span>
              <span>Data Management</span>
            </button>
            <button
              className={`tab-item ${activeTab === TABS.QUALITY ? 'active' : ''}`}
              onClick={() => setActiveTab(TABS.QUALITY)}
            >
              <span className="tab-icon">🚨</span>
              <span>Data Quality</span>
            </button>
            <button
              className={`tab-item ${activeTab === TABS.RULES ? 'active' : ''}`}
              onClick={() => setActiveTab(TABS.RULES)}
            >
              <span className="tab-icon">🔍</span>
              <span>Rule Checks</span>
            </button>
            <button
              className={`tab-item ${activeTab === TABS.RANKED ? 'active' : ''}`}
              onClick={() => setActiveTab(TABS.RANKED)}
            >
              <span className="tab-icon">🏆</span>
              <span>Ranked Trainsets</span>
            </button>
            <button
              className={`tab-item ${activeTab === TABS.HARMONIZATION ? 'active' : ''}`}
              onClick={() => setActiveTab(TABS.HARMONIZATION)}
            >
              <span className="tab-icon">🔄</span>
              <span>Data Harmonization</span>
            </button>
            <button
              className={`tab-item ${activeTab === TABS.SIMULATOR ? 'active' : ''}`}
              onClick={() => setActiveTab(TABS.SIMULATOR)}
            >
              <span className="tab-icon">🔮</span>
              <span>What-If Simulator</span>
            </button>
          </div>
        </div>

        {/* Status Message */}
        <StatusMessage message={message} />

        {/* Tab Content */}
        {activeTab === TABS.DATA && (
          <div className="tab-content">
            {/* Upload Panel */}
            <div className="upload-panel">
              <div className="upload-grid">
                {KEYS.map((key) => (
                  <div key={key} className="upload-item">
                    <label className="upload-label">
                      {key.toUpperCase().replace('_', ' ')}
                    </label>
                    <input
                      type="file"
                      accept=".csv"
                      className="file-input"
                      onChange={(e) => handleFileChange(e, key)}
                    />
                    {files[key] && (
                      <div className="file-selected">
                        ✅ {files[key].name}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="upload-actions">
                <button 
                  className="btn btn-primary"
                  onClick={handleUpload}
                  disabled={Object.keys(files).length === 0}
                >
                  📤 Upload Files
                </button>
                <button 
                  className="btn btn-secondary"
                  onClick={() => setFiles({})}
                >
                  🗑️ Clear All
                </button>
              </div>
            </div>

            {/* Canonical Data Section */}
            <div className="table-container">
              <div className="table-header">
                <h2 className="table-title">Canonical Snapshot (latest)</h2>
              </div>
              
              {loadingCanon && (
                <div className="loading-container">
                  <div className="loading-spinner"></div>
                  <div className="loading-text">Loading canonical dataset...</div>
                </div>
              )}
              
              {canonError && (
                <div className="error-container">
                  <div className="error-icon">⚠️</div>
                  <div className="error-message">Error: {canonError}</div>
                </div>
              )}
              
              {canonical?.length > 0 ? (
                <div className="data-management-view">
                  <SectionTabs 
                    activeSection={activeSection} 
                    setActiveSection={setActiveSection} 
                  />
                  <div className="section-content">
                    {activeSection === "simulator" ? (
                      <WhatIfSimulator />
                    ) : (
                      <DataSection 
                        activeSection={activeSection} 
                        canonical={canonical} 
                      />
                    )}
                  </div>
                </div>
              ) : !loadingCanon && !canonError && (
                <div className="empty-state">
                  <div className="empty-icon">📁</div>
                  <div className="empty-title">No Data Available</div>
                  <div className="empty-description">
                    Upload CSV files using the form above to generate canonical data.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === TABS.QUALITY && (
          <div className="tab-content">
            <div className="quality-container">
              <div className="table-header">
                <h2 className="table-title">Data Quality Dashboard</h2>
              </div>
              <QualityDashboard
                alerts={alerts || []}
                rejects={rejects || []}
                canonical={canonical || []}
                fetchQualityData={() => {}}
              />
            </div>
          </div>
        )}

        {activeTab === TABS.RULES && (
          <div className="tab-content">
            <div className="table-container">
              <div className="table-header">
                <h2 className="table-title">Rule Validation Results</h2>
              </div>
              {rulesLoading && (
                <div className="loading-container">
                  <div className="loading-spinner"></div>
                  <div className="loading-text">Loading rule checks...</div>
                </div>
              )}
              {rulesError && (
                <div className="error-container">
                  <div className="error-icon">⚠️</div>
                  <div className="error-message">Error: {rulesError}</div>
                </div>
              )}
              {!rulesLoading && !rulesError && (
                <RulesChecks 
                  rules={rules} 
                  loading={rulesLoading} 
                  error={rulesError} 
                />
              )}
            </div>
          </div>
        )}

        {activeTab === TABS.RANKED && (
          <div className="tab-content">
            <div className="ranking-container">
              <div className="table-header">
                <h2 className="table-title">Trainset Performance Rankings</h2>
              </div>
              <RankedTrainsets />
            </div>
          </div>
        )}

        {activeTab === TABS.HARMONIZATION && (
          <div className="tab-content">
            <div className="harmonization-container">
              <div className="table-header">
                <h2 className="table-title">Data Harmonization Hub</h2>
              </div>
              <DataHarmonization 
                onDataProcessed={refreshCanonicalData}
                endpoint={ENDPOINT}
              />
            </div>
          </div>
        )}

        {activeTab === TABS.SIMULATOR && (
          <div className="tab-content">
            <div className="simulator-container">
              <WhatIfSimulator />
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="app-footer">
        <div className="container">
          <p>&copy; 2025 KMRL - Kochi Metro Rail Limited. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
