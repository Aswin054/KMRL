import React from "react";
export default function CleaningTable({ canonical }) {
  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Slot</th>
          <th>Bay</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {canonical.map(row =>
          row.scheduled_cleaning && row.scheduled_cleaning.map((cl, index) => (
            <tr key={`${row.trainset_id}-${index}`}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{cl.slot || "N/A"}</td>
              <td>{cl.bay || "N/A"}</td>
              <td>{cl.updated_ts || "N/A"}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
