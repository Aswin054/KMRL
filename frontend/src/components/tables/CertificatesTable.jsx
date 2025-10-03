import React from "react";
export default function CertificatesTable({ canonical }) {
  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Type</th>
          <th>Status</th>
          <th>Valid From</th>
          <th>Valid To</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {canonical.map(row =>
          row.active_certificates && row.active_certificates.map((c, index) => (
            <tr key={`${row.trainset_id}-${index}`}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{c.cert_type || "N/A"}</td>
              <td>{c.status || "N/A"}</td>
              <td>{c.valid_from || "N/A"}</td>
              <td>{c.valid_to || "N/A"}</td>
              <td>{c.updated_ts || "N/A"}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
