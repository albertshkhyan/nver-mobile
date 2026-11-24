import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ApiError, REQUEST_TIMEOUT_MS, post } from '@/lib/api/client';
import { getSession, loadSession, startSession } from '@/lib/session';

type Reply = { status: number; body?: unknown; text?: string; headers?: Record<string, string> };

function reply({ status, body, text, headers = {} }: Reply) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k: string) => headers[k] ?? null },
    text: () => Promise.resolve(text ?? (body === undefined ? '' : JSON.stringify(body))),
  });
}

const fetchMock = jest.fn<(...args: any[]) => any>();
globalThis.fetch = fetchMock as unknown as typeof fetch;

beforeEach(() => {
  fetchMock.mockReset();
});

describe('errors of the API client', () => {
  it('reads the code and details of an error body', async () => {
    fetchMock.mockReturnValueOnce(reply({ status: 401, body: { code: 'INVALID_CREDENTIALS' } }));
    await expect(post('/api/v1/auth/login', { body: {} })).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('429: Retry-After from the header, or from details.retryAfterSeconds', async () => {
    fetchMock.mockReturnValueOnce(
      reply({ status: 429, body: { code: 'TOO_MANY_REQUESTS' }, headers: { 'Retry-After': '30' } }),
    );
    await expect(post('/x', { body: {} })).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS', retryAfterSeconds: 30 });

    fetchMock.mockReturnValueOnce(
      reply({ status: 429, body: { code: 'TOO_MANY_REQUESTS', details: { retryAfterSeconds: 120 } } }),
    );
    await expect(post('/x', { body: {} })).rejects.toMatchObject({ retryAfterSeconds: 120 });
  });

  it('a 5xx answer that is not the documented JSON counts as UNKNOWN', async () => {
    fetchMock.mockReturnValueOnce(reply({ status: 502, text: '<html>Bad gateway</html>' }));
    await expect(post('/x', { body: {} })).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });

  it('a request that does not reach the server is NETWORK', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(post('/x', { body: {} })).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
  });

  it('a request with no answer within the time limit is TIMEOUT', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementationOnce(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))),
    );
    const pending = post('/x', { body: {} });
    jest.advanceTimersByTime(REQUEST_TIMEOUT_MS);
    await expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' });
    jest.useRealTimers();
  });
});

describe('refresh on 401 (T-00-09 criterion 14, T-00-10 criterion 11)', () => {
  beforeEach(async () => {
    await startSession({ accessToken: 'old', refreshToken: 'refresh-1' });
  });

  it('calls refresh once and repeats the call', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ status: 401, body: { code: 'UNAUTHORIZED' } }))
      .mockReturnValueOnce(reply({ status: 200, body: { accessToken: 'new', accessTokenExpiresIn: 900 } }))
      .mockReturnValueOnce(reply({ status: 200, body: { ok: true } }));

    await expect(post('/api/v1/protected', { auth: true })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.test/api/v1/auth/refresh');
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer new');
  });

  it('two calls that hit 401 together share one refresh', async () => {
    fetchMock.mockImplementation((url: string, init: { headers: Record<string, string> }) => {
      if (url.endsWith('/auth/refresh')) return reply({ status: 200, body: { accessToken: 'new' } });
      return init.headers.Authorization === 'Bearer new'
        ? reply({ status: 200, body: { ok: true } })
        : reply({ status: 401, body: { code: 'UNAUTHORIZED' } });
    });
    await Promise.all([post('/a', { auth: true }), post('/b', { auth: true })]);
    const refreshes = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'));
    expect(refreshes).toHaveLength(1);
  });

  it('refresh answered SESSION_INVALID ends the login (the login screen opens)', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ status: 401, body: { code: 'UNAUTHORIZED' } }))
      .mockReturnValueOnce(reply({ status: 401, body: { code: 'SESSION_INVALID' } }));
    await expect(post('/api/v1/protected', { auth: true })).rejects.toBeInstanceOf(ApiError);
    expect(getSession().refreshToken).toBeNull();
    await loadSession();
    expect(getSession().refreshToken).toBeNull();
  });
});
