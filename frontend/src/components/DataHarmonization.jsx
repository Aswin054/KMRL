import React, { useState, useEffect } from 'react';

const DataHarmonization = ({ onDataProcessed, endpoint = 'http://localhost:5000' }) => {
  const [activeTab, setActiveTab] = useState('whatsapp');
  const [whatsappText, setWhatsappText] = useState('');
  const [manualData, setManualData] = useState({
    trainset_id: '',
    type: 'priority',
    reason: '',
    authorized_by: '',
    expiry: ''
  });
  const [files, setFiles] = useState([]);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [harmonizedData, setHarmonizedData] = useState(null);

  useEffect(() => {
    fetchHarmonizedData();
  }, []);

  const fetchHarmonizedData = async () => {
    try {
      const response = await fetch(`${endpoint}/harmonize/data`);
      const data = await response.json();
      setHarmonizedData(data);
    } catch (error) {
      console.error('Failed to fetch harmonized data:', error);
    }
  };

  const handleWhatsAppSubmit = async () => {
    if (!whatsappText.trim()) {
      setResults({ error: 'Please enter WhatsApp export text' });
      return;
    }
    
    setLoading(true);
    setResults(null);
    
    try {
      const response = await fetch(`${endpoint}/harmonize/whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ export_text: whatsappText })
      });
      
      const result = await response.json();
      setResults(result);
      
      if (result.status === 'success') {
        setWhatsappText('');
        fetchHarmonizedData();
        onDataProcessed && onDataProcessed();
      }
    } catch (error) {
      setResults({ error: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event) => {
    const selectedFiles = Array.from(event.target.files);
    if (selectedFiles.length === 0) return;

    setLoading(true);
    setResults(null);
    
    const formData = new FormData();
    selectedFiles.forEach((file, index) => {
      const sourceType = prompt(`Enter data source type for ${file.name} (e.g., maintenance_logs, incident_reports, departmental_export):`) || 'unknown';
      formData.append(`file_${index}`, file);
      formData.append(`file_${index}_source`, sourceType);
    });

    try {
      const response = await fetch(`${endpoint}/harmonize/upload`, {
        method: 'POST',
        body: formData
      });
      
      const result = await response.json();
      setResults(result);
      fetchHarmonizedData();
      onDataProcessed && onDataProcessed();
    } catch (error) {
      setResults({ error: error.message });
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  };

  const handleManualSubmit = async () => {
    if (!manualData.trainset_id || !manualData.reason) {
      setResults({ error: 'Please fill in required fields (Trainset ID and Reason)' });
      return;
    }
    
    setLoading(true);
    setResults(null);
    
    try {
      const response = await fetch(`${endpoint}/harmonize/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...manualData,
          timestamp: new Date().toISOString()
        })
      });
      
      const result = await response.json();
      setResults(result);
      
      if (result.status === 'success') {
        setManualData({
          trainset_id: '',
          type: 'priority',
          reason: '',
          authorized_by: '',
          expiry: ''
        });
        fetchHarmonizedData();
        onDataProcessed && onDataProcessed();
      }
    } catch (error) {
      setResults({ error: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setManualData(prev => ({ ...prev, [field]: value }));
  };

  const clearResults = () => {
    setResults(null);
  };

  const getTabIcon = (tabName) => {
    switch(tabName) {
      case 'whatsapp': return '💬';
      case 'files': return '📁';
      case 'manual': return '✍️';
      default: return '📄';
    }
  };

  const formatDataType = (type) => {
    return type.charAt(0).toUpperCase() + type.slice(1);
  };

  return (
    <div className="harmonization-content">
      {/* Header Section */}
      <div className="harmonization-header">
        <h2 className="harmonization-title">🔄 Data Harmonization Hub</h2>
        <p className="harmonization-subtitle">
          Process heterogeneous data sources: WhatsApp logs, manual entries, and departmental exports into unified canonical format.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="harmonization-tabs">
        <button
          className={`harmonization-tab ${activeTab === 'whatsapp' ? 'active' : ''}`}
          onClick={() => setActiveTab('whatsapp')}
        >
          <span className="tab-icon">{getTabIcon('whatsapp')}</span>
          <span>WhatsApp Export</span>
        </button>
        <button
          className={`harmonization-tab ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => setActiveTab('files')}
        >
          <span className="tab-icon">{getTabIcon('files')}</span>
          <span>File Upload</span>
        </button>
        <button
          className={`harmonization-tab ${activeTab === 'manual' ? 'active' : ''}`}
          onClick={() => setActiveTab('manual')}
        >
          <span className="tab-icon">{getTabIcon('manual')}</span>
          <span>Manual Entry</span>
        </button>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="loading-overlay">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <div className="loading-text">Processing data harmonization...</div>
          </div>
        </div>
      )}

      {/* Tab Content */}
      <div className="harmonization-panel">
        
        {/* WhatsApp Tab */}
        {activeTab === 'whatsapp' && (
          <div className="tab-panel">
            <div className="panel-header">
              <h3 className="panel-title">💬 WhatsApp Chat Export Processing</h3>
              <p className="panel-description">
                Import communication data from WhatsApp chat exports for analysis and integration
              </p>
            </div>

            <div className="input-section">
              <div className="control-group">
                <label className="control-label">
                  WhatsApp Export Content
                  <span className="required-indicator">*</span>
                </label>
                <textarea
                  className="textarea-field"
                  value={whatsappText}
                  onChange={(e) => setWhatsappText(e.target.value)}
                  placeholder="Paste your WhatsApp chat export here...

Example format:
[DD/MM/YYYY, HH:MM:SS] Contact Name: Message content
[15/09/2025, 14:30:25] John Doe: Trainset T001 needs maintenance check
[15/09/2025, 14:31:10] Jane Smith: Scheduling for tomorrow morning"
                  rows={12}
                  disabled={loading}
                />
                <div className="field-help">
                  <div className="help-section">
                    <h4>📋 Supported Chat Formats:</h4>
                    <ul>
                      <li>WhatsApp text export (.txt files)</li>
                      <li>Maintenance coordination chats</li>
                      <li>Emergency response communications</li>
                      <li>Departmental status updates</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="action-section">
                <button 
                  className="btn btn-primary"
                  onClick={handleWhatsAppSubmit}
                  disabled={!whatsappText.trim() || loading}
                >
                  <span className="btn-icon">🔄</span>
                  Process WhatsApp Data
                </button>
                <button 
                  className="btn btn-secondary"
                  onClick={() => setWhatsappText('')}
                  disabled={loading}
                >
                  <span className="btn-icon">🗑️</span>
                  Clear Text
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Files Tab */}
        {activeTab === 'files' && (
          <div className="tab-panel">
            <div className="panel-header">
              <h3 className="panel-title">📁 Departmental File Upload</h3>
              <p className="panel-description">
                Upload various departmental files for automated data extraction and harmonization
              </p>
            </div>

            <div className="input-section">
              <div className="upload-zone">
                <div className="upload-area">
                  <div className="upload-icon">📤</div>
                  <h4>Select Files to Upload</h4>
                  <p>Choose multiple files from different departments</p>
                  <input
                    type="file"
                    multiple
                    className="file-input-hidden"
                    id="file-upload"
                    onChange={handleFileUpload}
                    disabled={loading}
                    accept=".csv,.xlsx,.xls,.txt,.json"
                  />
                  <label htmlFor="file-upload" className="btn btn-primary">
                    <span className="btn-icon">📎</span>
                    Choose Files
                  </label>
                </div>
              </div>

              <div className="file-info">
                <div className="info-grid">
                  <div className="info-card">
                    <h4>🔧 Supported File Types</h4>
                    <ul>
                      <li>CSV spreadsheets (.csv)</li>
                      <li>Excel files (.xlsx, .xls)</li>
                      <li>Text files (.txt)</li>
                      <li>JSON data (.json)</li>
                    </ul>
                  </div>
                  
                  <div className="info-card">
                    <h4>📊 Data Source Examples</h4>
                    <ul>
                      <li>Maintenance logs</li>
                      <li>Incident reports</li>
                      <li>Departmental exports</li>
                      <li>Inspection records</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Manual Tab */}
        {activeTab === 'manual' && (
          <div className="tab-panel">
            <div className="panel-header">
              <h3 className="panel-title">✍️ Manual Data Entry</h3>
              <p className="panel-description">
                Directly input override data, priority adjustments, or special instructions
              </p>
            </div>

            <div className="input-section">
              <div className="form-container">
                <div className="form-grid">
                  <div className="control-group">
                    <label className="control-label">
                      Trainset ID
                      <span className="required-indicator">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      value={manualData.trainset_id}
                      onChange={(e) => handleInputChange('trainset_id', e.target.value)}
                      placeholder="e.g., T001, T002, T003"
                      disabled={loading}
                    />
                  </div>

                  <div className="control-group">
                    <label className="control-label">Entry Type</label>
                    <select
                      className="form-select"
                      value={manualData.type}
                      onChange={(e) => handleInputChange('type', e.target.value)}
                      disabled={loading}
                    >
                      <option value="priority">🔺 Priority Adjustment</option>
                      <option value="override">⚙️ System Override</option>
                      <option value="maintenance">🔧 Maintenance Note</option>
                      <option value="incident">⚠️ Incident Report</option>
                      <option value="inspection">🔍 Inspection Result</option>
                    </select>
                  </div>

                  <div className="control-group control-group-full">
                    <label className="control-label">
                      Reason/Description
                      <span className="required-indicator">*</span>
                    </label>
                    <textarea
                      className="textarea-field"
                      value={manualData.reason}
                      onChange={(e) => handleInputChange('reason', e.target.value)}
                      placeholder="Provide detailed reason for this entry..."
                      rows={4}
                      disabled={loading}
                    />
                  </div>

                  <div className="control-group">
                    <label className="control-label">Authorized By</label>
                    <input
                      type="text"
                      className="form-input"
                      value={manualData.authorized_by}
                      onChange={(e) => handleInputChange('authorized_by', e.target.value)}
                      placeholder="Enter authorizer name"
                      disabled={loading}
                    />
                  </div>

                  <div className="control-group">
                    <label className="control-label">Expiry Date</label>
                    <input
                      type="datetime-local"
                      className="form-input"
                      value={manualData.expiry}
                      onChange={(e) => handleInputChange('expiry', e.target.value)}
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="action-section">
                  <button 
                    className="btn btn-primary"
                    onClick={handleManualSubmit}
                    disabled={!manualData.trainset_id || !manualData.reason || loading}
                  >
                    <span className="btn-icon">💾</span>
                    Save Manual Entry
                  </button>
                  <button 
                    className="btn btn-secondary"
                    onClick={() => setManualData({
                      trainset_id: '',
                      type: 'priority',
                      reason: '',
                      authorized_by: '',
                      expiry: ''
                    })}
                    disabled={loading}
                  >
                    <span className="btn-icon">🔄</span>
                    Reset Form
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Results Display */}
        {results && (
          <div className={`results-panel ${results.error ? 'error' : 'success'}`}>
            <div className="results-header">
              <h4 className="results-title">
                {results.error ? '❌ Processing Error' : '✅ Processing Successful'}
              </h4>
              <button className="btn-close" onClick={clearResults}>
                ✕
              </button>
            </div>
            
            <div className="results-content">
              {results.error ? (
                <div className="error-details">
                  <p className="error-message">{results.error}</p>
                  <div className="error-actions">
                    <button className="btn btn-primary" onClick={clearResults}>
                      Try Again
                    </button>
                  </div>
                </div>
              ) : (
                <div className="success-details">
                  <p className="success-message">
                    Data harmonization completed successfully!
                  </p>
                  {results.processed_count && (
                    <div className="processing-stats">
                      <div className="stat-item">
                        <span className="stat-label">Records Processed:</span>
                        <span className="stat-value">{results.processed_count}</span>
                      </div>
                      {results.new_entries && (
                        <div className="stat-item">
                          <span className="stat-label">New Entries:</span>
                          <span className="stat-value">{results.new_entries}</span>
                        </div>
                      )}
                      {results.updated_entries && (
                        <div className="stat-item">
                          <span className="stat-label">Updated Entries:</span>
                          <span className="stat-value">{results.updated_entries}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {results.message && (
                    <p className="processing-message">{results.message}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Harmonized Data Preview */}
        {harmonizedData && harmonizedData.length > 0 && (
          <div className="preview-section">
            <div className="preview-header">
              <h4 className="preview-title">📊 Recent Harmonized Data</h4>
              <p className="preview-subtitle">
                Latest {Math.min(5, harmonizedData.length)} processed entries
              </p>
            </div>
            
            <div className="preview-table-container">
              <table className="data-table preview-table">
                <thead>
                  <tr>
                    <th>Trainset ID</th>
                    <th>Source</th>
                    <th>Type</th>
                    <th>Content Preview</th>
                    <th>Processed</th>
                  </tr>
                </thead>
                <tbody>
                  {harmonizedData.slice(0, 5).map((item, index) => (
                    <tr key={index}>
                      <td className="trainset-cell">
                        <span className="trainset-id">{item.trainset_id || 'N/A'}</span>
                      </td>
                      <td>
                        <span className="source-badge">{item.source || 'Manual'}</span>
                      </td>
                      <td>
                        <span className="type-badge">{formatDataType(item.type || 'General')}</span>
                      </td>
                      <td className="content-preview">
                        {item.content ? 
                          `${item.content.substring(0, 50)}${item.content.length > 50 ? '...' : ''}` : 
                          item.reason ? 
                          `${item.reason.substring(0, 50)}${item.reason.length > 50 ? '...' : ''}` :
                          'N/A'
                        }
                      </td>
                      <td>
                        <span className="timestamp">
                          {item.timestamp ? 
                            new Date(item.timestamp).toLocaleString() : 
                            'N/A'
                          }
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DataHarmonization;
