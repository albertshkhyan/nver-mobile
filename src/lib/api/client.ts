import { logApiExchange } from '@/lib/devtools/log-api';
import { endSession, getSession, setAccessToken } from '@/lib/session';

/**
 * The base URL of the Nvér API, from EXPO_PUBLIC_API_URL (for example in .env.local).
 * It is not in the specs yet: ask the Backend owner for the test server.
 */
const BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') ?? '';

/**
 * EXPO_PUBLIC_API_MOCK=1 answers every call from the in-memory mock of src/lib/api/mock/server.ts
 * instead of the network — development builds only. It stands in for the test server until that
 * is available; the test accounts are listed in that file.
 * A test APK for the team (a release build) gets the mock only when it is built with
 * EXPO_PUBLIC_API_MOCK_IN_RELEASE=1 as well; a normal release build never has it.
 */
export const USE_MOCK_API =
  process.env.EXPO_PUBLIC_API_MOCK === '1' &&
  (__DEV__ || process.env.EXPO_PUBLIC_API_MOCK_IN_RELEASE === '1');

/** The mock answers after this delay, so the loading states can be seen. */
const MOCK_DELAY_MS = 400;

/**
 * A refusal of the API. Every error body has statusCode, code, message, details, requestId,
 * path, timestamp; the app chooses its text by code (Backend T-00-06/07/08).
 * status 0 with code NETWORK: the request did not reach the server.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
    /** From the Retry-After header, or details.retryAfterSeconds (T-00-08, 429 on password-reset/code). */
    readonly retryAfterSeconds?: number,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

/** A request that gets no answer within this time ends as TIMEOUT. */
export const REQUEST_TIMEOUT_MS = 20_000;

function retryAfter(response: Response, details: unknown): number | undefined {
  const header = Number(response.headers.get('Retry-After'));
  if (Number.isFinite(header) && header > 0) return header;
  const fromDetails = (details as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds;
  return typeof fromDetails === 'number' && fromDetails > 0 ? fromDetails : undefined;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: Record<string, unknown>;
  /** Send the access token, refreshing it once on 401 UNAUTHORIZED. */
  auth?: boolean;
};

function headerRecord(headers: Headers): Record<string, string> {
  const record: Record<string, string> = {};
  if (typeof headers?.forEach !== 'function') return record;
  headers.forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

async function send(
  path: string,
  { method = 'POST', body, auth }: RequestOptions,
  accessToken?: string | null,
) {
  if (!USE_MOCK_API && !BASE_URL) throw new ApiError(0, 'NO_BASE_URL');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const url = `${USE_MOCK_API ? 'mock://nver' : BASE_URL}${path}`;
  const started = Date.now();
  if (USE_MOCK_API) {
    // Required here, not imported at the top, so that a release build leaves the mock out.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { handleMockRequest } = require('./mock/server') as typeof import('./mock/server');
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    const answer = handleMockRequest(method, path, body, headers);
    logApiExchange({
      url,
      method,
      requestHeaders: headers,
      requestBody: body ?? null,
      status: answer.status,
      responseBody: answer.body ?? null,
      responseHeaders: answer.headers ?? {},
      duration: Date.now() - started,
    });
    if (answer.status >= 400) {
      const e = answer.body as { code: string; details?: unknown };
      throw new ApiError(answer.status, e.code, e.details);
    }
    return answer.body;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  let text: string;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    text = await response.text();
  } catch {
    const code = controller.signal.aborted ? 'TIMEOUT' : 'NETWORK';
    logApiExchange({
      url,
      method,
      requestHeaders: headers,
      requestBody: body ?? null,
      status: 0,
      responseBody: { code },
      responseHeaders: {},
      duration: Date.now() - started,
    });
    throw new ApiError(0, code);
  } finally {
    clearTimeout(timer);
  }

  const json = text ? safeParse(text) : undefined;
  logApiExchange({
    url,
    method,
    requestHeaders: headers,
    requestBody: body ?? null,
    status: response.status,
    responseBody: json ?? (text || null),
    responseHeaders: headerRecord(response.headers),
    duration: Date.now() - started,
  });
  if (!response.ok) {
    // An answer without the documented error body (a proxy page, say) counts as UNKNOWN.
    const error = (json ?? {}) as { code?: unknown; details?: unknown };
    const code = typeof error.code === 'string' ? error.code : 'UNKNOWN';
    throw new ApiError(response.status, code, error.details, retryAfter(response, error.details));
  }
  return json;
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

let refreshing: Promise<string> | null = null;

/**
 * POST /api/v1/auth/refresh with the stored refreshToken (T-00-07). Calls that hit 401 at the
 * same time share one refresh. On 401 SESSION_INVALID the login ends and the login screen opens.
 */
function refreshAccessToken(): Promise<string> {
  refreshing ??= (async () => {
    const { refreshToken } = getSession();
    if (!refreshToken) throw new ApiError(401, 'SESSION_INVALID');
    try {
      const result = (await send('/api/v1/auth/refresh', { body: { refreshToken } })) as {
        accessToken: string;
      };
      setAccessToken(result.accessToken);
      return result.accessToken;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'SESSION_INVALID') await endSession();
      throw error;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** A protected GET of the Nvér API. */
export function get<T>(path: string): Promise<T> {
  return post<T>(path, { method: 'GET', auth: true });
}

/** POST to the Nvér API. Protected calls refresh the access token once on 401 UNAUTHORIZED. */
export async function post<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!options.auth) return (await send(path, options)) as T;

  let token = getSession().accessToken ?? (await refreshAccessToken());
  try {
    return (await send(path, options, token)) as T;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || error.code !== 'UNAUTHORIZED') {
      throw error;
    }
    token = await refreshAccessToken();
    return (await send(path, options, token)) as T;
  }
}
