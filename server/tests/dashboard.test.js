const request = require('supertest');
const app = require('../src/app');
const Service = require('../src/models/Service');
const Check = require('../src/models/Check');
const Incident = require('../src/models/Incident');
const { startTestDb, stopTestDb, clearDb } = require('./helpers/testDb');

const HOUR_MS = 60 * 60 * 1000;

async function makeService(overrides = {}) {
  const n = Math.floor(Math.random() * 1e9);
  return Service.create({
    name: overrides.name || 'Example',
    url: overrides.url || `https://example-${n}.com`,
    intervalSeconds: 60,
    status: overrides.status || 'unknown',
  });
}

async function makeCheck(serviceId, ok, ageHours) {
  return Check.create({
    serviceId,
    ok,
    statusCode: ok ? 200 : 500,
    responseTimeMs: 25,
    error: ok ? null : 'HTTP 500',
    checkedAt: new Date(Date.now() - ageHours * HOUR_MS),
  });
}

describe('GET /api/dashboard/summary', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test('empty database returns all zeros', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 0, up: 0, down: 0, unknown: 0, openIncidents: 0 });
  });

  test('counts services by status and open incidents', async () => {
    const up = await makeService({ status: 'up' });
    const down = await makeService({ status: 'down' });
    await makeService({ status: 'unknown' });
    await Incident.create({
      serviceId: down._id,
      status: 'open',
      startedAt: new Date(),
      reason: 'HTTP 500',
    });
    // A resolved incident must not count as open.
    await Incident.create({
      serviceId: up._id,
      status: 'resolved',
      startedAt: new Date(Date.now() - 2 * HOUR_MS),
      resolvedAt: new Date(Date.now() - HOUR_MS),
      durationMs: HOUR_MS,
      reason: 'HTTP 500',
    });

    const res = await request(app).get('/api/dashboard/summary');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 3, up: 1, down: 1, unknown: 1, openIncidents: 1 });
  });
});

describe('uptime24h', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test('3 passed + 1 failed in the last 24h gives 75 on list and detail', async () => {
    const service = await makeService();
    await makeCheck(service._id, true, 1);
    await makeCheck(service._id, true, 2);
    await makeCheck(service._id, true, 3);
    await makeCheck(service._id, false, 4);

    const list = await request(app).get('/api/services');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].uptime24h).toBe(75);

    const detail = await request(app).get(`/api/services/${service._id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.uptime24h).toBe(75);
  });

  test('a check older than 24h is excluded', async () => {
    const service = await makeService();
    await makeCheck(service._id, true, 1);
    await makeCheck(service._id, false, 25); // stale failure must not count

    const detail = await request(app).get(`/api/services/${service._id}`);
    expect(detail.body.uptime24h).toBe(100);
  });

  test('2 of 3 passed rounds to 66.7', async () => {
    const service = await makeService();
    await makeCheck(service._id, true, 1);
    await makeCheck(service._id, true, 2);
    await makeCheck(service._id, false, 3);

    const detail = await request(app).get(`/api/services/${service._id}`);
    expect(detail.body.uptime24h).toBe(66.7);
  });

  test('no checks in the last 24h gives null', async () => {
    const fresh = await makeService();
    const staleOnly = await makeService();
    await makeCheck(staleOnly._id, true, 26);

    const list = await request(app).get('/api/services');
    const byId = new Map(list.body.map((s) => [String(s.id), s.uptime24h]));
    expect(byId.get(String(fresh._id))).toBeNull();
    expect(byId.get(String(staleOnly._id))).toBeNull();
  });
});

describe('GET /api/incidents', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test('filters by status and rejects a bogus status with 400', async () => {
    const a = await makeService();
    const b = await makeService();
    await Incident.create({
      serviceId: a._id,
      status: 'open',
      startedAt: new Date(Date.now() - 2 * HOUR_MS),
      reason: 'HTTP 500',
    });
    await Incident.create({
      serviceId: b._id,
      status: 'resolved',
      startedAt: new Date(Date.now() - 3 * HOUR_MS),
      resolvedAt: new Date(Date.now() - 2 * HOUR_MS),
      durationMs: HOUR_MS,
      reason: 'timeout',
    });

    const all = await request(app).get('/api/incidents');
    expect(all.status).toBe(200);
    expect(all.body).toHaveLength(2);

    const open = await request(app).get('/api/incidents?status=open');
    expect(open.body).toHaveLength(1);
    expect(open.body[0].status).toBe('open');
    expect(open.body[0].id).toMatch(/^[0-9a-fA-F]{24}$/);

    const resolved = await request(app).get('/api/incidents?status=resolved');
    expect(resolved.body).toHaveLength(1);
    expect(resolved.body[0].status).toBe('resolved');
    expect(resolved.body[0].durationMs).toBe(HOUR_MS);

    const bogus = await request(app).get('/api/incidents?status=bogus');
    expect(bogus.status).toBe(400);
  });
});
