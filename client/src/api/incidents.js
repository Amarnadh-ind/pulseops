import request from './http.js';

// GET /api/incidents           -> all incidents, newest start first
// GET /api/incidents?status=open|resolved
//
// There is no per-service incidents endpoint, so the detail page fetches all
// incidents and filters by serviceId itself. Fine at MVP scale; a dedicated
// endpoint would be the fix if the list ever grows large.
//
// Incident shape: { id, serviceId, status, startedAt, resolvedAt, durationMs, reason }
export function listIncidents(status) {
  const query = status ? `?status=${status}` : '';
  return request(`/api/incidents${query}`);
}
