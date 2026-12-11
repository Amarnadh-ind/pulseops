const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Service = require('../src/models/Service');
const Check = require('../src/models/Check');
const Incident = require('../src/models/Incident');
const { startTestDb, stopTestDb, clearDb } = require('./helpers/testDb');

const unknownId = () => new mongoose.Types.ObjectId().toString();

async function makeService() {
  return Service.create({
    name: 'Example',
    url: 'https://example.com',
    intervalSeconds: 60,
  });
}

describe('bad and unknown ids', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test.each(['abc', '123abc'])('GET /api/services/%s returns 400', async (id) => {
    const res = await request(app).get(`/api/services/${id}`);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid request data');
  });

  test('DELETE with a bad id returns 400', async () => {
    const res = await request(app).delete('/api/services/abc');
    expect(res.status).toBe(400);
  });

  test('GET checks with a bad id returns 400', async () => {
    const res = await request(app).get('/api/services/abc/checks');
    expect(res.status).toBe(400);
  });

  test('GET with a well-formed unknown id returns 404', async () => {
    const res = await request(app).get(`/api/services/${unknownId()}`);
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Service not found');
  });

  test('DELETE with a well-formed unknown id returns 404', async () => {
    const res = await request(app).delete(`/api/services/${unknownId()}`);
    expect(res.status).toBe(404);
  });

  test('GET checks with a well-formed unknown id returns 404', async () => {
    const res = await request(app).get(`/api/services/${unknownId()}/checks`);
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/services/:id cascade', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test('returns 204 and removes the service, its checks and its incidents', async () => {
    const service = await makeService();
    await Check.create({
      serviceId: service._id,
      ok: true,
      statusCode: 200,
      responseTimeMs: 10,
      error: null,
      checkedAt: new Date(),
    });
    await Incident.create({
      serviceId: service._id,
      status: 'open',
      startedAt: new Date(),
      reason: 'HTTP 500',
    });
    await Incident.create({
      serviceId: service._id,
      status: 'resolved',
      startedAt: new Date(Date.now() - 60_000),
      resolvedAt: new Date(),
      durationMs: 60_000,
      reason: 'timeout',
    });

    const res = await request(app).delete(`/api/services/${service._id}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');

    expect(await Service.findById(service._id)).toBeNull();
    expect(await Check.countDocuments({ serviceId: service._id })).toBe(0);
    expect(await Incident.countDocuments({ serviceId: service._id })).toBe(0);

    const after = await request(app).get(`/api/services/${service._id}`);
    expect(after.status).toBe(404);
  });

  test('GET checks lists the recorded checks newest first', async () => {
    const service = await makeService();
    const older = new Date(Date.now() - 10_000);
    const newer = new Date(Date.now() - 1_000);
    await Check.create({
      serviceId: service._id,
      ok: false,
      statusCode: 500,
      responseTimeMs: 9,
      error: 'HTTP 500',
      checkedAt: older,
    });
    await Check.create({
      serviceId: service._id,
      ok: true,
      statusCode: 200,
      responseTimeMs: 11,
      error: null,
      checkedAt: newer,
    });

    const res = await request(app).get(`/api/services/${service._id}/checks`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].ok).toBe(true);
    expect(String(res.body[0].serviceId)).toBe(String(service._id));
    expect(res.body[0].id).toMatch(/^[0-9a-fA-F]{24}$/);
    expect(res.body[0]._id).toBeUndefined();
    expect(res.body[0].__v).toBeUndefined();
  });
});

describe('smoke routes', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('unknown path returns 404 in the standard error shape', async () => {
    const res = await request(app).get('/no-such-route');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Not found', details: [] } });
  });
});
