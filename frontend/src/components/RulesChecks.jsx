import React from "react";

export default function RulesChecks({ rules, loading, error }) {
  if (loading) return <p>Loading rule checks...</p>;
  if (error) return <p className="error">Error: {error}</p>;
  if (!rules || rules.length === 0) return <p>No rule check results found.</p>;

  return (
    <table className="rules-table">
      <thead>
        <tr>
          <th>Trainset</th>
          <th>Rule Code</th>
          <th>Status</th>
          <th>Message</th>
        </tr>
      </thead>
      <tbody>
        {rules.map((r, i) => (
          <tr key={i} className={r.ok ? "status-ok" : "status-fail"}>
            <td>{r.trainset}</td>
            <td>{r.rule}</td>
            <td>{r.ok ? "PASS" : "FAIL"}</td>
            <td>{r.msg || "-"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
