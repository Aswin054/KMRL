import React from "react";
export default function BrandingTable({ canonical }) {
  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Brand</th>
          <th>Hours Pending</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {canonical.map(row =>
          row.branding_commits && row.branding_commits.map((br, index) => (
            <tr key={`${row.trainset_id}-${index}`}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{br.brand || "N/A"}</td>
              <td>{br.hours_pending || "N/A"}</td>
              <td>{br.updated_ts || "N/A"}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
