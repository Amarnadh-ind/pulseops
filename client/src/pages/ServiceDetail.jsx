import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge.jsx';
import IncidentList from '../components/IncidentList.jsx';
import Loading from '../components/Loading.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { getService, listServiceChecks } from '../api/services.js';
import { listIncidents } from '../api/incidents.js';
import { formatDateTime, formatMs, formatUptime } from '../utils/format.js';

// One service: info, recent checks, and its incidents. All three requests
// run in parallel. There is no per-service incidents endpoint, so we fetch
// every incident and keep the ones for this service (serviceId === id).
export default function ServiceDetail() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [serviceData, checkList, allIncidents] = await Promise.all([
          getService(id),
          listServiceChecks(id, 50),
          listIncidents(),
        ]);
        if (cancelled) return;
        setService(serviceData);
        setChecks(checkList);
        setIncidents(allIncidents.filter((incident) => incident.serviceId === id));
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <div>
      <Link to="/" className="back-link">
        ← Back to dashboard
      </Link>

      {loading ? (
        <Loading message="Loading service…" />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : service ? (
        <>
          <section className="detail-info" aria-label="Service information">
            <h2>{service.name}</h2>
            <p className="detail-url">{service.url}</p>
            <dl className="detail-grid">
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={service.status} />
                </dd>
              </div>
              <div>
                <dt>Uptime 24h</dt>
                <dd>{formatUptime(service.uptime24h)}</dd>
              </div>
              <div>
                <dt>Last response</dt>
                <dd>{formatMs(service.lastResponseTimeMs)}</dd>
              </div>
              <div>
                <dt>Last checked</dt>
                <dd>{formatDateTime(service.lastCheckedAt)}</dd>
              </div>
              <div>
                <dt>Check interval</dt>
                <dd>{service.intervalSeconds} seconds</dd>
              </div>
            </dl>
          </section>

          <section aria-label="Recent checks">
            <h2>Recent checks</h2>
            {checks.length === 0 ? (
              <p className="empty-state">
                No checks yet — the scheduler has not run for this service.
              </p>
            ) : (
              <ul className="check-list">
                {checks.map((check) => (
                  <li key={check._id} className="check-item">
                    <span className={check.ok ? 'check-ok' : 'check-failed'}>
                      {check.ok ? 'Passed' : 'Failed'}
                    </span>
                    <span>
                      {check.statusCode !== null && check.statusCode !== undefined
                        ? `HTTP ${check.statusCode}`
                        : check.error || 'no response'}
                    </span>
                    <span>{formatMs(check.responseTimeMs)}</span>
                    <span>{formatDateTime(check.checkedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Incidents">
            <h2>Incidents</h2>
            <IncidentList incidents={incidents} />
          </section>
        </>
      ) : null}
    </div>
  );
}
