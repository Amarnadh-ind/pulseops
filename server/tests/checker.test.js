const { checkService } = require('../src/services/checker');
const { respondWith, timeoutClient, refuseClient } = require('./helpers/fakeHttpClient');

// Pure unit tests: checkService with an injected fake HTTP client, so these
// never touch the network or the database. Public-looking URLs are used so
// the checker's own SSRF literal guard does not interfere (except where the
// guard itself is under test).
const service = (url) => ({ url });

describe('checkService with a fake HTTP client', () => {
  test('200 response is a pass', async () => {
    const client = respondWith(200);
    const result = await checkService(service('https://example.com'), client);
    expect(result.ok).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(result.error).toBeNull();
    expect(typeof result.responseTimeMs).toBe('number');
    // The SSRF guard is handed to the HTTP client as its DNS lookup.
    expect(typeof client.lastOptions.lookup).toBe('function');
  });

  test('500 response is a failure with the HTTP status as the error', async () => {
    const client = respondWith(500);
    const result = await checkService(service('https://example.com'), client);
    expect(result.ok).toBe(false);
    expect(result.statusCode).toBe(500);
    expect(result.error).toBe('HTTP 500');
  });

  test('timeout fails the check and destroys the request', async () => {
    const client = timeoutClient();
    const result = await checkService(service('https://example.com'), client);
    expect(result.ok).toBe(false);
    expect(result.statusCode).toBeNull();
    expect(result.error).toBe('timeout');
    expect(client.lastRequest.destroyed).toBe(true);
    expect(client.lastRequest.timeoutMs).toBe(5000);
  });

  test('connection refused fails with the network error code', async () => {
    const client = refuseClient('ECONNREFUSED');
    const result = await checkService(service('https://example.com'), client);
    expect(result.ok).toBe(false);
    expect(result.statusCode).toBeNull();
    expect(result.error).toBe('ECONNREFUSED');
    expect(client.lastRequest.destroyed).toBe(true);
  });

  test('redirects are not followed: 302 is a pass and the client is called once', async () => {
    const client = respondWith(302, { location: 'https://example.com/other' });
    const result = await checkService(service('https://example.com'), client);
    expect(result.ok).toBe(true);
    expect(result.statusCode).toBe(302);
    expect(result.error).toBeNull();
    expect(client.calls).toBe(1);
  });

  test('unparseable or non-http(s) URL fails without calling the client', async () => {
    const client = respondWith(200);
    for (const url of ['not-a-url', 'ftp://example.com/file']) {
      const result = await checkService(service(url), client);
      expect(result.ok).toBe(false);
      expect(result.statusCode).toBeNull();
      expect(result.error).toBe('Invalid URL');
    }
    expect(client.calls).toBe(0);
  });

  test('private IP literals are blocked before any request is made', async () => {
    const client = respondWith(200);
    for (const url of ['http://127.0.0.1:3000/', 'http://169.254.169.254/latest/meta-data/']) {
      const result = await checkService(service(url), client);
      expect(result.ok).toBe(false);
      expect(result.statusCode).toBeNull();
      expect(result.error).toBe('Blocked private or loopback address');
    }
    expect(client.calls).toBe(0);
  });
});
