import type {
  CreateMediaSFURoomOptions,
  CreateRoomOnMediaSFUType,
  JoinMediaSFURoomOptions,
  JoinRoomOnMediaSFUType,
} from 'mediasfu-reactjs';

const backendUrl = (process.env.REACT_APP_VOIP_API_URL || 'http://localhost:3002').replace(/\/$/, '');
type RoomResult = Awaited<ReturnType<CreateRoomOnMediaSFUType>>;

async function roomRequest(path: string, payload: object): Promise<RoomResult> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 20_000);
  try {
    const response = await fetch(`${backendUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const responseText = await response.text();
    const isHtml = response.headers.get('content-type')?.includes('text/html') ||
      /^\s*<(?:!doctype\s+html|html)/i.test(responseText);
    let result: { success?: boolean; data?: RoomResult['data']; error?: string } | null = null;
    try {
      result = responseText ? JSON.parse(responseText) : {};
    } catch {
      return {
        success: false,
        data: {
          error: isHtml
            ? 'The VOIP backend returned HTML instead of JSON. Check REACT_APP_VOIP_API_URL.'
            : 'The VOIP backend returned an invalid response.',
        },
      };
    }
    if (!response.ok || !result?.success || !result.data) {
      return {
        success: false,
        data: { error: result?.error || `Room request failed (${response.status}).` },
      };
    }
    return { success: true, data: result.data };
  } catch (error) {
    return {
      success: false,
      data: {
        error: timedOut
          ? 'The VOIP backend timed out. Check your connection and try again.'
          : 'Unable to connect to the VOIP backend. Check that it is running and reachable.',
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

export const createRoomViaBackend: CreateRoomOnMediaSFUType = async ({ payload }) =>
  roomRequest('/api/rooms/create', payload as CreateMediaSFURoomOptions);

export const joinRoomViaBackend: JoinRoomOnMediaSFUType = async ({ payload }) =>
  roomRequest('/api/rooms/join', payload as JoinMediaSFURoomOptions);

/** Inert values: both privileged room requests are replaced above. */
export const clientPlaceholderCredentials = {
  apiUserName: 'client00',
  apiKey: '0'.repeat(64),
};
