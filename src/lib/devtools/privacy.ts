/**
 * Blanks out secrets before anything reaches the devtools: passwords, verification codes, tokens
 * and the Authorization header (the same rule as the team's other app). Only the shape is kept.
 */
const SENSITIVE_HEADERS = new Set(['authorization', 'cookie', 'set-cookie']);
const SENSITIVE_SUBSTRINGS = ['password', 'token', 'secret', 'authorization', 'bearer'];
const SENSITIVE_EXACT = new Set(['code']);

export const REDACTED = '[redacted]';

function isSensitiveKey(key: string, exact: boolean): boolean {
  const lower = key.toLowerCase();
  return (
    (exact && SENSITIVE_EXACT.has(lower)) || SENSITIVE_SUBSTRINGS.some((s) => lower.includes(s))
  );
}

/**
 * `side: 'request'` also blanks a key named exactly "code" (the 6-digit codes the app sends).
 * Responses keep "code": there it is the error code (CODE_WRONG, …), which is what one debugs.
 */
export function redactBody(value: unknown, side: 'request' | 'response' = 'request'): unknown {
  if (Array.isArray(value)) return value.map((v) => redactBody(v, side));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        isSensitiveKey(k, side === 'request') && v != null ? REDACTED : redactBody(v, side),
      ]),
    );
  }
  return value;
}

export function redactHeaders(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [
      k,
      SENSITIVE_HEADERS.has(k.toLowerCase()) ? REDACTED : v,
    ]),
  );
}
