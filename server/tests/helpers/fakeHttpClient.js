const { EventEmitter } = require('events');

// Fake HTTP clients with the exact shape checkService accepts:
//   get(url, options, callback) -> request (EventEmitter with setTimeout
//   and destroy); callback(response) where response is an EventEmitter with
//   statusCode that emits 'data' then 'end'.
// Tests inject these so no real network call is ever made, and timeout /
// connection-refused cases settle immediately instead of waiting 5s.

function makeResponse(statusCode, headers = {}) {
  const res = new EventEmitter();
  res.statusCode = statusCode;
  res.headers = headers;
  res.destroy = () => {}; // real IncomingMessage has destroy(); the checker calls it on oversize bodies
  // Emit asynchronously, like a real HTTP response stream.
  process.nextTick(() => {
    res.emit('data', Buffer.from('test body'));
    res.emit('end');
  });
  return res;
}

function makeRequest(onTimeout) {
  const req = new EventEmitter();
  req.destroyed = false;
  req.destroy = () => {
    req.destroyed = true;
  };
  // Real behaviour: the timeout callback fires only if the deadline passes
  // with no response. The fake timeout client triggers it explicitly.
  req.setTimeout = (ms, callback) => {
    req.timeoutMs = ms;
    req.timeoutCallback = callback;
    if (onTimeout) process.nextTick(onTimeout);
  };
  return req;
}

function createFakeHttpClient(behavior) {
  const client = {
    calls: 0,
    lastRequest: null,
    get(url, options, callback) {
      client.calls += 1;
      client.lastUrl = url;
      client.lastOptions = options;

      if (behavior.type === 'respond') {
        const req = makeRequest(null);
        client.lastRequest = req;
        process.nextTick(() => callback(makeResponse(behavior.statusCode, behavior.headers)));
        return req;
      }

      if (behavior.type === 'timeout') {
        const req = makeRequest(() => {
          if (req.timeoutCallback) req.timeoutCallback();
        });
        client.lastRequest = req;
        return req; // never calls back: the timeout must settle the check
      }

      if (behavior.type === 'refuse') {
        const req = makeRequest(null);
        client.lastRequest = req;
        process.nextTick(() => {
          const err = new Error('connect ECONNREFUSED');
          err.code = behavior.code || 'ECONNREFUSED';
          req.emit('error', err);
        });
        return req;
      }

      throw new Error(`Unknown fake client behavior: ${behavior.type}`);
    },
  };
  return client;
}

const respondWith = (statusCode, headers) =>
  createFakeHttpClient({ type: 'respond', statusCode, headers });
const timeoutClient = () => createFakeHttpClient({ type: 'timeout' });
const refuseClient = (code) => createFakeHttpClient({ type: 'refuse', code });

module.exports = { createFakeHttpClient, respondWith, timeoutClient, refuseClient };
