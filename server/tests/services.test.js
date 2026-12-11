const request = require('supertest');
const app = require('../src/app');
const Service = require('../src/models/Service');
const { startTestDb, stopTestDb, clearDb } = require('./helpers/testDb');

describe('POST /api/services', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  test('valid create returns 201 with an id and stores the document', async () => {
    const res = await request(app)
      .post('/api/services')
      .send({ name: 'Example', url: 'https://example.com', intervalSeconds: 60 });

    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^[0-9a-fA-F]{24}$/);
    expect(res.body._id).toBeUndefined();
    expect(res.body.name).toBe('Example');
    expect(res.body.url).toBe('https://example.com');
    expect(res.body.intervalSeconds).toBe(60);
    expect(res.body.status).toBe('unknown');
    expect(await Service.countDocuments()).toBe(1);
    expect(await Service.findById(res.body.id)).not.toBeNull();
  });

  test('duplicate URL returns 409', async () => {
    const payload = { name: 'Example', url: 'https://example.com', intervalSeconds: 60 };
    const first = await request(app).post('/api/services').send(payload);
    expect(first.status).toBe(201);

    const res = await request(app).post('/api/services').send(payload);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('URL already registered');
    expect(await Service.countDocuments()).toBe(1);
  });

  test('invalid URL returns 400', async () => {
    const res = await request(app).post('/api/services').send({ name: 'Bad', url: 'not-a-url' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid request data');
    expect(await Service.countDocuments()).toBe(0);
  });

  test('ftp URL returns 400', async () => {
    const res = await request(app)
      .post('/api/services')
      .send({ name: 'Files', url: 'ftp://example.com/file' });
    expect(res.status).toBe(400);
    expect(await Service.countDocuments()).toBe(0);
  });

  test('URL with credentials returns 400', async () => {
    const res = await request(app)
      .post('/api/services')
      .send({ name: 'Creds', url: 'https://user:pass@example.com' });
    expect(res.status).toBe(400);
    expect(await Service.countDocuments()).toBe(0);
  });

  test('interval below the minimum returns 400', async () => {
    const res = await request(app)
      .post('/api/services')
      .send({ name: 'Too fast', url: 'https://example.com', intervalSeconds: 10 });
    expect(res.status).toBe(400);
    expect(await Service.countDocuments()).toBe(0);
  });

  test('malformed JSON body returns 400', async () => {
    const res = await request(app)
      .post('/api/services')
      .set('Content-Type', 'application/json')
      .send('{invalid');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Malformed JSON body');
    expect(await Service.countDocuments()).toBe(0);
  });
});
