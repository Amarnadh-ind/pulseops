import { useCallback, useEffect, useRef, useState } from 'react';
import SummaryCards from '../components/SummaryCards.jsx';
import ServiceTable from '../components/ServiceTable.jsx';
import ServiceForm from '../components/ServiceForm.jsx';
import Loading from '../components/Loading.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { listServices, createService, deleteService } from '../api/services.js';
import { getDashboardSummary } from '../api/dashboard.js';

const REFRESH_MS = 15000;

// Dashboard page. Loads services + summary together, then silently reloads
// every 15 seconds so statuses and uptime move without flickering back to
// the loading spinner. Guards: `inFlight` stops overlapping refreshes and
// `mounted` stops setState after unmount. `hasLoaded` flips once the first
// load finishes (success or failure), which is what stops the spinner —
// after that, the page shows content, an error banner, or an empty state.
export default function Dashboard() {
  const [services, setServices] = useState([]);
  const [summary, setSummary] = useState(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const [serviceList, dashboardSummary] = await Promise.all([
        listServices(),
        getDashboardSummary(),
      ]);
      if (!mounted.current) return;
      setServices(serviceList);
      setSummary(dashboardSummary);
      setError(null);
    } catch (err) {
      if (!mounted.current) return;
      // First load: shown as the error state. Later auto-refresh failures
      // keep the last good data on screen and appear as a banner instead.
      setError(err);
    } finally {
      inFlight.current = false;
      if (mounted.current) setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function handleCreate(data) {
    setSubmitting(true);
    setFormError(null);
    try {
      await createService(data);
      await load();
      return true;
    } catch (err) {
      setFormError(err);
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(service) {
    const confirmed = window.confirm(
      `Delete "${service.name}"? Its checks and incidents will also be removed.`,
    );
    if (!confirmed) return;

    setDeletingId(service.id);
    try {
      await deleteService(service.id);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setDeletingId(null);
    }
  }

  const showFirstLoadError = hasLoaded && error && services.length === 0 && summary === null;

  return (
    <div>
      <header className="app-header">
        <h1>PulseOps</h1>
        <span className="refresh-note">Auto-refreshes every 15 seconds</span>
      </header>

      {!hasLoaded ? (
        <Loading message="Loading services…" />
      ) : showFirstLoadError ? (
        <ErrorMessage error={error} />
      ) : (
        <>
          <SummaryCards summary={summary} />

          {error ? <ErrorMessage error={error} /> : null}

          <section aria-label="Services">
            {services.length === 0 ? (
              <p className="empty-state">No services yet — add your first one below.</p>
            ) : (
              <ServiceTable services={services} onDelete={handleDelete} deletingId={deletingId} />
            )}
          </section>
        </>
      )}

      <section aria-label="Add a service">
        <ServiceForm onSubmit={handleCreate} error={formError} submitting={submitting} />
      </section>
    </div>
  );
}
