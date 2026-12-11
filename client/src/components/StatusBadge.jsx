// Pill showing a service status: up / down / unknown.
// The CSS class carries the colour: .badge-up, .badge-down, .badge-unknown.
export default function StatusBadge({ status }) {
  const value = status || 'unknown';
  return <span className={`badge badge-${value}`}>{value}</span>;
}
