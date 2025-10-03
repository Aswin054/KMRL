import React from "react";
export default function UploadPanel({ keys, files, handleFileChange, handleUpload, fetchCanonical, downloadCSV, message }) {
  return (
    <>
      <div className="upload-grid">
        {keys.map((k) => (
          <div key={k} className="file-row">
            <label className="file-label">{k.toUpperCase()}</label>
            <input type="file" accept=".csv" onChange={e => handleFileChange(e, k)} className="file-input" />
          </div>
        ))}
      </div>
      <div className="actions">
        <button onClick={handleUpload} className="btn primary">📤 Upload & Create Snapshot</button>
        <button onClick={fetchCanonical} className="btn secondary">🔄 Refresh Canonical</button>
        <button onClick={downloadCSV} className="btn warning">⬇ Download CSV</button>
      </div>
      {message && <pre className="message">{message}</pre>}
    </>
  );
}
