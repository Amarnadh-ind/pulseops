const request = require('supertest');
const app = require('../src/app');
const Service = require('../src/models/Service');
const { isPrivateIp } = require('../src/utils/ssrf');
const { startTestDb, stopTestDb, clearDb } = require('./helpers/testDb');

describe('isPrivateIp', () => {
  const privateIps = [
    '10.0.0.1',
    '10.255.255.255',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '127.0.0.1',
    '169.254.169.254', // link-local + cloud metadata endpoint
    '0.0.0.0',
    '100.64.0.1', // carrier-grade NAT range
    '::1',
    '::',
    'fd00::1',
    'fe80::1',
    'fe81::1', // rest of fe80::/10
    'febf::1', // last address block of fe80::/10
    '::ffff:7f00:1', // hex IPv4-mapped loopback (127.0.0.1)
  ];

  test.each(privateIps)('treats %s as private', (ip) => {
    expect(isPrivateIp(ip)).toBe(true);
  });

  const publicValues = [
    '8.8.8.8',
    '93.184.216.34',
    '11.0.0.1',
    '172.15.0.1', // just below 172.16.0.0/12
    '172.32.0.1', // just above 172.16.0.0/12
    '192.169.0.1',
    '2606:4700:4700::1111', // public IPv6
    'fec0::1', // just above fe80::/10
    'example.com', // not an IP at all
    '',
    null,
    undefined,
  ];

  test.each(publicValues)('treats %j as not private', (value) => {
    expect(isPrivateIp(value)).toBe(false);
  });
});

describe('POST /api/services with private or local URLs', () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearDb);

  const blockedUrls = [
    'http://localhost:4000',
    'http://127.0.0.1',
    'http://127.0.0.1:3000/x',
    'http://169.254.169.254/latest/meta-data/',
    'http://10.0.0.5',
    'http://192.168.1.1',
    'http://172.16.0.5',
  ];

  test.each(blockedUrls)('rejects %s with 400 and stores nothing', async (url) => {
    const res = await request(app).post('/api/services').send({ name: 'Blocked', url });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid request data');
    expect(res.body.error.details.length).toBeGreaterThan(0);
    expect(await Service.countDocuments()).toBe(0);
  });
});
