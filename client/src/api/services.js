import request from './http.js';

// GET /api/services -> [{ id, name, url, intervalSeconds, status,
//                         lastCheckedAt, lastResponseTimeMs, uptime24h, createdAt }]
export function listServices() {
  return request('/api/services');
}

// GET /api/services/:id -> one service (same shape, with uptime24h)
export function getService(id) {
  return request(`/api/services/${id}`);
}

// POST /api/services { name, url, intervalSeconds? } -> 201 created service
// intervalSeconds is optional on the server (defaults to 60).
export function createService(data) {
  return request('/api/services', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// DELETE /api/services/:id -> 204, also deletes its checks and incidents
export function deleteService(id) {
  return request(`/api/services/${id}`, { method: 'DELETE' });
}

// GET /api/services/:id/checks?limit=50 -> raw check documents, newest first:
// [{ _id, serviceId, ok, statusCode, responseTimeMs, error, checkedAt }]
export function listServiceChecks(id, limit = 50) {
  return request(`/api/services/${id}/checks?limit=${limit}`);
}
