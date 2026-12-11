// Shown while the first load is in flight. Auto-refresh is silent and
// never swaps this in, so the dashboard does not flicker every 15s.
export default function Loading({ message = 'Loading…' }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
