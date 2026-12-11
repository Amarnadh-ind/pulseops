import { formatDateTime, formatDurationMs } from '../utils/format.js';

// Incidents for one service (the detail page filters by serviceId).
// Resolved incidents show their stored durationMs; an open incident has no
// duration yet, so we show how long it has been open instead.
export default function IncidentList({ incidents }) {
  if (!incidents || incidents.length === 0) {
    return <p className="empty-state">No incidents recorded for this service.</p>;
  }

  return (
    <ul className="incident-list">
      {incidents.map((incident) => {
        const isOpen = incident.status === 'open';
        const duration = isOpen
          ? formatDurationMs(Date.now() - new Date(incident.startedAt).getTime())
          : formatDurationMs(incident.durationMs);

        return (
          <li key={incident.id} className="incident-item">
            <span className={`badge ${isOpen ? 'badge-down' : 'badge-resolved'}`}>
              {incident.status}
            </span>
            <span className="incident-when">
              Started {formatDateTime(incident.startedAt)}
              {!isOpen && incident.resolvedAt
                ? ` · resolved ${formatDateTime(incident.resolvedAt)}`
                : null}
            </span>
            <span className="incident-duration">
              {isOpen ? 'open for ' : 'duration '}
              {duration}
            </span>
            {incident.reason ? <span className="incident-reason">({incident.reason})</span> : null}
          </li>
        );
      })}
    </ul>
  );
}
