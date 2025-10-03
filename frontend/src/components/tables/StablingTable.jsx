import React from "react";
export default function StablingTable({ canonical }) {
  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Bay</th>
          <th>Cost</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {canonical.map(row =>
          row.stabling_position && (
            <tr key={row.trainset_id}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{row.stabling_position.bay || "N/A"}</td>
              <td>{row.stabling_position.path_cost || "N/A"}</td>
              <td>{row.stabling_position.updated_ts || "N/A"}</td>
            </tr>
          )
        )}
      </tbody>
    </table>
  );
}
