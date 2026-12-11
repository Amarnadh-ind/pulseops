const Service = require('../src/models/Service');
const Check = require('../src/models/Check');
const Incident = require('../src/models/Incident');
const { processCheckResult } = require('../src/services/incidentService');
const { startTestDb, stopTestDb, clearDb } = require('./helpers/testDb');

// FAILURE_THRESHOLD is forced to 2 by tests/setupEnv.js, so the second
// consecutive failure must open the incident.
const failure = { ok: false, statusCode: 500, responseTimeMs: 42, error: 'HTTP 500' };
const success = { ok: true, statusCode: 200, responseTimeMs: 37, error: null };

async function makeService() {
  return Service.create({
    name: 'Example',
    url: 'https://example.com',
    intervalSeconds: 60,
  });
}

describe('incident lifecycle via processCheckResult', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test('one failure below the threshold opens no incident', async () => {
    const service = await makeService();
    await processCheckResult(service, failure);

    expect(await Incident.countDocuments({ serviceId: service._id })).toBe(0);
    const reloaded = await Service.findById(service._id);
    expect(reloaded.consecutiveFailures).toBe(1);
    expect(reloaded.status).toBe('unknown');
    expect(await Check.countDocuments({ serviceId: service._id })).toBe(1);
  });

  test('reaching the threshold opens exactly one incident and marks the service down', async () => {
    const service = await makeService();
    await processCheckResult(service, failure);
    await processCheckResult(service, failure);

    const incidents = await Incident.find({ serviceId: service._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].status).toBe('open');
    expect(incidents[0].reason).toBe('HTTP 500');
    expect(incidents[0].resolvedAt).toBeNull();
    expect(incidents[0].durationMs).toBeNull();
    expect(incidents[0].startedAt).toBeInstanceOf(Date);

    const reloaded = await Service.findById(service._id);
    expect(reloaded.status).toBe('down');
    expect(reloaded.consecutiveFailures).toBe(2);
  });

  test('continued failures do not open a second incident', async () => {
    const service = await makeService();
    await processCheckResult(service, failure);
    await processCheckResult(service, failure);
    await processCheckResult(service, failure);

    expect(await Incident.countDocuments({ serviceId: service._id })).toBe(1);
    expect(await Incident.countDocuments({ serviceId: service._id, status: 'open' })).toBe(1);
    const reloaded = await Service.findById(service._id);
    expect(reloaded.status).toBe('down');
    expect(reloaded.consecutiveFailures).toBe(3);
  });

  test('recovery resolves the incident and sets durationMs', async () => {
    const service = await makeService();
    await processCheckResult(service, failure);
    await processCheckResult(service, failure);

    // Backdate the open incident so the resolved duration is deterministic.
    const startedAt = new Date(Date.now() - 60_000);
    await Incident.updateOne({ serviceId: service._id }, { $set: { startedAt } });

    await processCheckResult(service, success);

    const incident = await Incident.findOne({ serviceId: service._id });
    expect(incident.status).toBe('resolved');
    expect(incident.resolvedAt).toBeInstanceOf(Date);
    expect(incident.durationMs).toBeGreaterThanOrEqual(60_000);
    expect(incident.durationMs).toBe(incident.resolvedAt - startedAt);

    const reloaded = await Service.findById(service._id);
    expect(reloaded.status).toBe('up');
    expect(reloaded.consecutiveFailures).toBe(0);
    expect(await Check.countDocuments({ serviceId: service._id })).toBe(3);
  });
});
