import request from './http.js';

// GET /api/dashboard/summary -> { total, up, down, unknown, openIncidents }
export function getDashboardSummary() {
  return request('/api/dashboard/summary');
}
