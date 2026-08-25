const DEFAULT_ROOM_API_URL = 'https://mediasfu.com/v1/rooms/';

function requireCredentials(env = process.env) {
  if (!env.MEDIASFU_API_USERNAME || !env.MEDIASFU_API_KEY) {
    const error = new Error('MediaSFU server credentials are not configured.');
    error.statusCode = 503;
    error.publicMessage = 'The room service is not configured yet.';
    throw error;
  }
}

class MediaSFURoomApi {
  constructor({ env = process.env, fetchImpl = globalThis.fetch, timeoutMs = 20000 } = {}) {
    requireCredentials(env);
    if (typeof fetchImpl !== 'function') throw new Error('Node.js 18 or newer is required.');
    this.username = env.MEDIASFU_API_USERNAME;
    this.apiKey = env.MEDIASFU_API_KEY;
    this.url = env.MEDIASFU_ROOM_API_URL || DEFAULT_ROOM_API_URL;
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  async call(payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    let response;
    try {
      response = await this.fetch(this.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.username}:${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (cause) {
      const error = new Error(
        controller.signal.aborted
          ? 'MediaSFU room request timed out.'
          : 'MediaSFU room endpoint is unreachable.',
        { cause },
      );
      error.statusCode = controller.signal.aborted ? 504 : 502;
      error.publicMessage = controller.signal.aborted
        ? 'The room service timed out. Try again.'
        : 'The room service cannot reach MediaSFU. Try again shortly.';
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    let data;
    try {
      data = await response.json();
    } catch (cause) {
      if (response.ok) {
        const error = new Error('MediaSFU room endpoint returned invalid JSON.', { cause });
        error.statusCode = 502;
        error.publicMessage = 'The room service received an invalid upstream response.';
        throw error;
      }
      data = {};
    }
    if (!response.ok) {
      const error = new Error(data.error || `MediaSFU room request failed (${response.status}).`);
      error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
      error.publicMessage = error.statusCode === 400
        ? error.message
        : 'The room service could not complete the upstream request.';
      throw error;
    }
    return data;
  }

  create({ userName, duration, capacity }) {
    return this.call({
      action: 'create',
      userName,
      duration,
      capacity,
      eventType: 'conference',
      recordOnly: false,
      dataBuffer: true,
      bufferType: 'all',
      supportSIP: true,
      directionSIP: 'both',
    });
  }

  join({ userName, meetingID }) {
    return this.call({ action: 'join', userName, meetingID });
  }
}

module.exports = { DEFAULT_ROOM_API_URL, MediaSFURoomApi, requireCredentials };
