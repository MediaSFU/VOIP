const cors = require('cors');
const express = require('express');
const fs = require('fs');
const path = require('path');
const { MediaSFURoomApi } = require('./room-api');

function loadDotEnv(file = path.join(__dirname, '.env')) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
}

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

function bad(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function validateName(value) {
  const result = clean(value);
  if (!/^[A-Za-z0-9_-]{2,20}$/.test(result)) {
    throw bad('userName must be 2-20 letters, numbers, underscores, or hyphens.');
  }
  return result;
}

function validateMeetingId(value) {
  const result = clean(value);
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(result)) throw bad('meetingID is invalid.');
  return result;
}

function positiveInteger(value, field, fallback, maximum) {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw bad(`${field} must be an integer between 1 and ${maximum}.`);
  }
  return parsed;
}

function createApplication({ roomApi } = {}) {
  const app = express();
  let resolvedRoomApi = roomApi;
  const getRoomApi = () => {
    if (!resolvedRoomApi) resolvedRoomApi = new MediaSFURoomApi();
    return resolvedRoomApi;
  };

  app.use(cors());
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', (_request, response) => {
    response.json({ success: true, service: 'mediasfu-voip-room-proxy' });
  });

  app.post('/api/rooms/create', async (request, response, next) => {
    try {
      const input = request.body || {};
      const data = await getRoomApi().create({
        userName: validateName(input.userName),
        duration: positiveInteger(input.duration, 'duration', 30, 1440),
        capacity: positiveInteger(input.capacity, 'capacity', 5, 10000),
      });
      response.status(201).json({ success: true, data });
    } catch (error) { next(error); }
  });

  app.post('/api/rooms/join', async (request, response, next) => {
    try {
      const input = request.body || {};
      const data = await getRoomApi().join({
        userName: validateName(input.userName),
        meetingID: validateMeetingId(input.meetingID),
      });
      response.json({ success: true, data });
    } catch (error) { next(error); }
  });

  app.use((error, _request, response, _next) => {
    const status = error.statusCode || error.status || 500;
    const publicMessage = error.type === 'entity.parse.failed'
      ? 'Request body must be valid JSON.'
      : error.publicMessage;
    response.status(status).json({
      success: false,
      error: publicMessage ||
        (status >= 500 ? 'The room service could not complete the request.' : error.message),
    });
  });
  return app;
}

function start() {
  loadDotEnv();
  const port = Number(process.env.PORT || 3002);
  return createApplication().listen(port, () => {
    console.log(`MediaSFU VOIP room proxy listening on port ${port}.`);
  });
}

if (require.main === module) start();
module.exports = { createApplication, loadDotEnv, start };
