import { useState, useEffect } from "react";
import axios from "axios";

const ENDPOINT = "http://localhost:5000";

export default function useRulesChecks(interval = 15000) {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    async function fetchData() {
      try {
        const res = await axios.get(`${ENDPOINT}/rules/checks`);
        if (mounted) {
          setRules(res.data);
          setLoading(false);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setError(err.message || "Failed to fetch rules");
          setLoading(false);
        }
      }
    }

    fetchData();
    const timer = setInterval(fetchData, interval);

    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [interval]);

  return { rules, loading, error };
}
