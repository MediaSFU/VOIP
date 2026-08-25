const { afterEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { createApplication } = require('./server');
const { MediaSFURoomApi } = require('./room-api');

const servers = [];
afterEach(() => Promise.all(servers.splice(0).map(
  (server) => new Promise((resolve) => server.close(resolve)),
)));

async function serve(roomApi) {
  const server = createApplication({ roomApi }).listen(0);
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

test('creates and joins without accepting credentials from clients', async () => {
  const calls = [];
  const base = await serve({
    async create(input) { calls.push(['create', input]); return { meetingID: 'voip-test-room' }; },
    async join(input) { calls.push(['join', input]); return { meetingID: input.meetingID, allow: true }; },
  });
  const created = await fetch(`${base}/api/rooms/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'Host_1', duration: 30, capacity: 5, apiKey: 'ignored' }),
  });
  assert.equal(created.status, 201);
  const joined = await fetch(`${base}/api/rooms/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'Guest_1', meetingID: 'voip-test-room' }),
  });
  assert.equal(joined.status, 200);
  assert.deepEqual(calls, [
    ['create', { userName: 'Host_1', duration: 30, capacity: 5 }],
    ['join', { userName: 'Guest_1', meetingID: 'voip-test-room' }],
  ]);
});

test('rejects invalid public input before calling MediaSFU', async () => {
  let called = false;
  const base = await serve({ async create() { called = true; } });
  const response = await fetch(`${base}/api/rooms/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: '<script>', capacity: 0 }),
  });
  assert.equal(response.status, 400);
  assert.equal(called, false);
});

test('server adapter fixes SIP room options and keeps its key out of the body', async () => {
  let request;
  const api = new MediaSFURoomApi({
    env: {
      MEDIASFU_API_USERNAME: 'server-user',
      MEDIASFU_API_KEY: 'server-secret',
      MEDIASFU_ROOM_API_URL: 'https://staging.mediasfu.com/v1/rooms/',
    },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ meetingID: 'voip-test-room' }) };
    },
  });
  await api.create({ userName: 'Host_1', duration: 30, capacity: 5 });
  const body = JSON.parse(request.options.body);
  assert.equal(request.options.headers.Authorization, 'Bearer server-user:server-secret');
  assert.equal(request.options.body.includes('server-secret'), false);
  assert.deepEqual({
    eventType: body.eventType,
    supportSIP: body.supportSIP,
    directionSIP: body.directionSIP,
    dataBuffer: body.dataBuffer,
    bufferType: body.bufferType,
  }, {
    eventType: 'conference',
    supportSIP: true,
    directionSIP: 'both',
    dataBuffer: true,
    bufferType: 'all',
  });
});

test('malformed JSON is a safe client error, not an internal server error', async () => {
  const base = await serve({});
  const response = await fetch(`${base}/api/rooms/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '<!DOCTYPE html>',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    success: false,
    error: 'Request body must be valid JSON.',
  });
});

test('normalizes an unreachable MediaSFU endpoint without leaking fetch details', async () => {
  const api = new MediaSFURoomApi({
    env: {
      MEDIASFU_API_USERNAME: 'server-user',
      MEDIASFU_API_KEY: 'server-secret',
    },
    fetchImpl: async () => { throw new TypeError('getaddrinfo ENOTFOUND secret-host'); },
  });
  const base = await serve(api);
  const response = await fetch(`${base}/api/rooms/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'Host_1' }),
  });
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.equal(body.error, 'The room service cannot reach MediaSFU. Try again shortly.');
  assert.equal(JSON.stringify(body).includes('secret-host'), false);
});

test('normalizes an upstream timeout', async () => {
  const api = new MediaSFURoomApi({
    env: {
      MEDIASFU_API_USERNAME: 'server-user',
      MEDIASFU_API_KEY: 'server-secret',
    },
    timeoutMs: 5,
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')));
    }),
  });
  const base = await serve(api);
  const response = await fetch(`${base}/api/rooms/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'Host_1' }),
  });
  assert.equal(response.status, 504);
  assert.equal((await response.json()).error, 'The room service timed out. Try again.');
});

test('normalizes a successful upstream response that is not JSON', async () => {
  const api = new MediaSFURoomApi({
    env: {
      MEDIASFU_API_USERNAME: 'server-user',
      MEDIASFU_API_KEY: 'server-secret',
    },
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => { throw new SyntaxError('Unexpected token <'); },
    }),
  });
  const base = await serve(api);
  const response = await fetch(`${base}/api/rooms/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'Host_1' }),
  });
  assert.equal(response.status, 502);
  assert.equal(
    (await response.json()).error,
    'The room service received an invalid upstream response.',
  );
});
