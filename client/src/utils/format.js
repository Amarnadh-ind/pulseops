// Small formatting helpers shared by the table, the detail page and the
// incident list. The server sends null for "no data yet" (a brand-new
// service has uptime24h: null, lastCheckedAt: null, ...), so every helper
// here is null-safe and returns a readable placeholder instead of "null".

export function formatDateTime(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMs(value) {
  if (value === null || value === undefined) return 'n/a';
  return `${value} ms`;
}

export function formatUptime(value) {
  if (value === null || value === undefined) return 'n/a';
  return `${value}%`;
}

// Milliseconds -> "2m 05s" (or "1h 02m"). Used for incident durations.
export function formatDurationMs(value) {
  if (value === null || value === undefined) return 'n/a';
  const totalSeconds = Math.floor(value / 1000);
  const seconds = totalSeconds % 60;
  if (totalSeconds < 60) return `${seconds}s`;

  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (totalMinutes < 60) return `${totalMinutes}m ${ss}s`;

  const hours = Math.floor(totalMinutes / 60);
  return `${hours}h ${mm}m`;
}
