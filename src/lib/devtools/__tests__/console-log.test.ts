import { describe, expect, it } from '@jest/globals';

import { apiLogLine } from '@/lib/devtools/console-log';
import type { ApiExchange } from '@/lib/devtools/log-api';

const exchange = (over: Partial<ApiExchange>): ApiExchange => ({
  url: 'https://nver-api.example/api/v1/auth/login',
  method: 'POST',
  requestHeaders: {},
  requestBody: { email: 'a@b.c', password: 'secret' },
  status: 200,
  responseBody: { accessToken: 'tok' },
  responseHeaders: { 'x-request-id': 'req-1' },
  duration: 120,
  ...over,
});

describe('the [api] log line', () => {
  it('gives method, path, status, duration and the requestId — never the body', () => {
    const line = apiLogLine(exchange({}));
    expect(line).toBe('[api] POST /api/v1/auth/login → 200 120ms requestId=req-1');
    expect(line).not.toContain('secret');
    expect(line).not.toContain('tok');
  });

  it('adds the error code of a refusal, and takes the requestId from the body without the header', () => {
    const line = apiLogLine(
      exchange({ status: 401, responseHeaders: {}, responseBody: { code: 'INVALID_CREDENTIALS', requestId: 'req-2' } }),
    );
    expect(line).toBe('[api] POST /api/v1/auth/login → 401 INVALID_CREDENTIALS 120ms requestId=req-2');
  });

  it('marks a call that never reached the server', () => {
    expect(apiLogLine(exchange({ status: 0, responseHeaders: {}, responseBody: { code: 'NETWORK' } }))).toBe(
      '[api] POST /api/v1/auth/login → 0 NETWORK 120ms',
    );
  });
});
