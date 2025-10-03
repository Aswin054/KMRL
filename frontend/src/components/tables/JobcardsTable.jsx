import React from "react";
export default function JobcardsTable({ canonical }) {
  if (!canonical || canonical.length === 0) {
    return <p className="no-data">No canonical data available. Upload some files first.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>Trainset ID</th>
          <th>Jobcard ID</th>
          <th>Status</th>
          <th>Priority</th>
          <th>Component</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {canonical.map(row =>
          row.latest_jobcards && row.latest_jobcards.map((jc, index) => (
            <tr key={`${row.trainset_id}-${index}`}>
              <td>{row.trainset_id || "N/A"}</td>
              <td>{jc.jobcard_id || "N/A"}</td>
              <td>{jc.status || "N/A"}</td>
              <td>{jc.priority || "N/A"}</td>
              <td>{jc.component || "N/A"}</td>
              <td>{jc.updated_ts || "N/A"}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
