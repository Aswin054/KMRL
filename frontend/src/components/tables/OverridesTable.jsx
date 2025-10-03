import React from "react";
export default function OverridesTable({ canonical }) {
  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Override Note</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {canonical.map(row =>
          row.manual_overrides && (
            <tr key={row.trainset_id}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{row.manual_overrides.override_note || "N/A"}</td>
              <td>{row.manual_overrides.updated_ts || "N/A"}</td>
            </tr>
          )
        )}
      </tbody>
    </table>
  );
}
