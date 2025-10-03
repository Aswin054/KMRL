import React, { useState, useEffect, useCallback } from "react";
import QualityDashboard from "../components/QualityDashboard";

const ENDPOINT = "http://localhost:5000";

export default function DataQuality() {
  // State for alerts, rejects, canonical data
  const [alerts, setAlerts] = useState([]);
  const [rejects, setRejects] = useState([]);
  const [canonical, setCanonical] = useState([]);

  const [loading, setLoading] = useState({
    alerts: true,
    rejects: true,
    canonical: true,
  });

  const [error, setError] = useState({
    alerts: null,
    rejects: null,
    canonical: null,
  });

  // Generic fetch function with error handling
  const fetchData = useCallback(async (url, setter, loadingKey, errorKey) => {
    setLoading(prev => ({ ...prev, [loadingKey]: true }));
    setError(prev => ({ ...prev, [errorKey]: null }));
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setter(data);
    } catch (err) {
      setError(prev => ({ ...prev, [errorKey]: err.message }));
    } finally {
      setLoading(prev => ({ ...prev, [loadingKey]: false }));
    }
  }, []);

  // Polling intervals
  useEffect(() => {
    fetchData(`${ENDPOINT}/quality/alerts`, setAlerts, "alerts", "alerts");
    const alertsTimer = setInterval(() => {
      fetchData(`${ENDPOINT}/quality/alerts`, setAlerts, "alerts", "alerts");
    }, 15000);

    fetchData(`${ENDPOINT}/quality/rejects`, setRejects, "rejects", "rejects");
    const rejectsTimer = setInterval(() => {
      fetchData(`${ENDPOINT}/quality/rejects`, setRejects, "rejects", "rejects");
    }, 15000);

    fetchData(`${ENDPOINT}/canonical`, setCanonical, "canonical", "canonical");
    const canonicalTimer = setInterval(() => {
      fetchData(`${ENDPOINT}/canonical`, setCanonical, "canonical", "canonical");
    }, 10000);

    return () => {
      clearInterval(alertsTimer);
      clearInterval(rejectsTimer);
      clearInterval(canonicalTimer);
    };
  }, [fetchData]);

  const fetchQualityData = () => {
    fetchData(`${ENDPOINT}/quality/alerts`, setAlerts, "alerts", "alerts");
    fetchData(`${ENDPOINT}/quality/rejects`, setRejects, "rejects", "rejects");
    fetchData(`${ENDPOINT}/canonical`, setCanonical, "canonical", "canonical");
  };

  return (
    <div>
      <h2>🚨 Data Quality</h2>
      {loading.alerts && <p>Loading alerts...</p>}
      {error.alerts && <p style={{color:"red"}}>Alerts Error: {error.alerts}</p>}
      {loading.rejects && <p>Loading rejects...</p>}
      {error.rejects && <p style={{color:"red"}}>Rejects Error: {error.rejects}</p>}
      {loading.canonical && <p>Loading canonical snapshot...</p>}
      {error.canonical && <p style={{color:"red"}}>Snapshot Error: {error.canonical}</p>}

      <QualityDashboard
        alerts={alerts || []}
        rejects={rejects || []}
        canonical={canonical || []}
        fetchQualityData={fetchQualityData}
      />
      <button onClick={fetchQualityData} style={{marginTop:"10px"}}>
        Refresh Data Manually
      </button>
    </div>
  );
}
