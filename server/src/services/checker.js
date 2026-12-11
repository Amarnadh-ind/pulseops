const dns = require('dns');
const http = require('http');
const https = require('https');
const net = require('net');
const { config } = require('../config/env');
const { isPrivateIp } = require('../utils/ssrf');

const TIMEOUT_MS = 5000;
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB — we only need the status code, so discarding the body is fine.

// SSRF guard at connect time: Node calls this lookup to resolve the hostname and then
// connects to the exact address it returns, so rejecting a private address here blocks
// domains that point at private IPs (and DNS-rebinding tricks), not just literal URLs.
function ssrfLookup(hostname, options, callback) {
  dns.lookup(hostname, options, (err, address, family) => {
    if (err) return callback(err);
    // Node 20+ asks for ALL addresses (options.all), so `address` can be an array of
    // { address, family }. Normalise to a list and block if ANY address is private.
    const addresses = Array.isArray(address) ? address : [{ address, family }];
    if (!config.ALLOW_PRIVATE_TARGETS && addresses.some((a) => isPrivateIp(a.address))) {
      return callback(new Error(`Blocked private or loopback address for ${hostname}`));
    }
    return callback(null, address, family);
  });
}

// The real HTTP client. It mirrors http.get's shape — get(url, options, callback) returning
// a request — so tests can inject a fake with the same shape and never touch the network.
// Redirects are deliberately not followed: a 3xx response is just a response (status < 400 = ok).
const defaultClient = {
  get(url, options, callback) {
    const requester = url.protocol === 'https:' ? https : http;
    return requester.get(url, { ...options, timeout: TIMEOUT_MS }, callback);
  },
};

function checkService(service, httpClient = defaultClient) {
  const startedAt = Date.now();
  const elapsed = () => Date.now() - startedAt;

  let url;
  try {
    url = new URL(service.url);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('bad protocol');
  } catch {
    return Promise.resolve({
      ok: false,
      statusCode: null,
      responseTimeMs: elapsed(),
      error: 'Invalid URL',
    });
  }

  // Node may skip DNS entirely for IP literals, so reject private literals up front.
  if (!config.ALLOW_PRIVATE_TARGETS && net.isIP(url.hostname) && isPrivateIp(url.hostname)) {
    return Promise.resolve({
      ok: false,
      statusCode: null,
      responseTimeMs: elapsed(),
      error: 'Blocked private or loopback address',
    });
  }

  return new Promise((resolve) => {
    // A request can fail in several ways (timeout, then an error event after destroy, ...).
    // The settled flag guarantees the promise resolves exactly once, with the first outcome.
    let settled = false;
    const settle = (result) => {
      if (settled) return;
      settled = true;
      resolve({ responseTimeMs: elapsed(), ...result });
    };

    const fail = (req, statusCode, error) => {
      settle({ ok: false, statusCode, error });
      if (req) req.destroy();
    };

    let req;
    try {
      req = httpClient.get(url, { lookup: ssrfLookup }, (res) => {
        const statusCode = res.statusCode;
        let bytesRead = 0;

        res.on('data', (chunk) => {
          bytesRead += chunk.length;
          if (bytesRead > MAX_BODY_BYTES) {
            // We already know the status code, so settle now, then stop reading.
            settle({
              ok: statusCode < 400,
              statusCode,
              error: statusCode >= 400 ? `HTTP ${statusCode}` : null,
            });
            res.destroy();
            req.destroy();
          }
        });

        res.on('end', () => {
          if (statusCode < 400) {
            settle({ ok: true, statusCode, error: null });
          } else {
            settle({ ok: false, statusCode, error: `HTTP ${statusCode}` });
          }
        });

        res.on('error', (err) => fail(req, statusCode, err.code || err.message));
      });
    } catch (err) {
      settle({ ok: false, statusCode: null, error: err.code || err.message });
      return;
    }

    req.on('error', (err) => fail(req, null, err.code || err.message));

    req.setTimeout(TIMEOUT_MS, () => fail(req, null, 'timeout'));
  });
}

module.exports = { checkService, defaultClient };
