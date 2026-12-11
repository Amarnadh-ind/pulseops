import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { formatDateTime, formatMs, formatUptime } from '../utils/format.js';

// Presentational only: the page owns fetching and decides about the
// confirm dialog — this component just reports onDelete(service).
export default function ServiceTable({ services, onDelete, deletingId }) {
  return (
    <div className="table-wrap">
      <table className="service-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th>Uptime 24h</th>
            <th>Last response</th>
            <th>Last checked</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {services.map((service) => (
            <tr key={service.id}>
              <td>
                <Link to={`/services/${service.id}`} className="service-name">
                  {service.name}
                </Link>
                <span className="service-url">{service.url}</span>
              </td>
              <td>
                <StatusBadge status={service.status} />
              </td>
              <td>{formatUptime(service.uptime24h)}</td>
              <td>{formatMs(service.lastResponseTimeMs)}</td>
              <td>{formatDateTime(service.lastCheckedAt)}</td>
              <td className="row-actions">
                <button
                  type="button"
                  className="button button-danger"
                  onClick={() => onDelete(service)}
                  disabled={deletingId === service.id}
                >
                  {deletingId === service.id ? 'Deleting…' : 'Delete'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
