import React, { useState } from "react";
import UploadPanel from "../components/UploadPanel";
import SectionTabs from "../components/SectionTabs";
import DataSection from "../components/DataSection";
import usePolling from "../utils/usePolling";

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

export default function DataManagement() {
  const [files, setFiles] = useState({});
  const [message, setMessage] = useState(null);
  const [activeSection, setActiveSection] = useState("jobcards");

  const { data: canonical, loading, error } = usePolling(`${ENDPOINT}/canonical`, 10000);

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
      await fetch(`${ENDPOINT}/upload`, {
        method: "POST",
        body: form,
      });
      setMessage("✅ Upload complete. Snapshot created!");
    } catch (err) {
      setMessage("❌ Upload error: " + err.message);
    }
  }

  function downloadCSV() {
    window.location = `${ENDPOINT}/download`;
  }

  return (
    <div>
      <h2>📊 Data Management</h2>
      <UploadPanel
        keys={KEYS}
        files={files}
        handleFileChange={handleFileChange}
        handleUpload={handleUpload}
        downloadCSV={downloadCSV}
        message={message}
      />

      {loading && <p>Loading canonical snapshot…</p>}
      {error && <p className="error">{error}</p>}

      {canonical && canonical.length > 0 ? (
        <>
          <SectionTabs activeSection={activeSection} setActiveSection={setActiveSection} />
          <DataSection activeSection={activeSection} canonical={canonical} />
        </>
      ) : (
        <p>No canonical data available. Upload some files first.</p>
      )}
    </div>
  );
}
