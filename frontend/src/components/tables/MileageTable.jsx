import React from "react";

export default function MileageTable({ canonical }) {
  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Cumulative Kms</th>
          <th>Last Reading Timestamp</th>
        </tr>
      </thead>
      <tbody>
        {canonical.map((row) => (
          <tr key={row.trainset_id}>
            <td>{row.trainset_id || "N/A"}</td>
            <td>
              {row.cumulative_kms != null && !isNaN(Number(row.cumulative_kms))
                ? Number(row.cumulative_kms).toFixed(1)
                : "N/A"}
            </td>
            <td>{row.last_mileage_ts || "N/A"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
