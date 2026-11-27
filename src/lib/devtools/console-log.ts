import type { ApiExchange } from './log-api';
import { redactBody } from './privacy';

/**
 * Plain-text logs for finding bugs: they appear in the Metro terminal, and the E2E runner saves
 * them next to each run's videos (e2e/artifacts/<run>/metro.log). Development builds only.
 *
 * Every line starts with a tag that can be searched for:
 *   [api]    one line per call: method, path, status, error code, duration, the server's requestId
 *   [screen] each screen that opens
 *   [crash]  an uncaught JavaScript error
 * The requestId is what the Backend owner needs to find the call in the server logs. Bodies are
 * left out except the error body of a failed call, with passwords, codes and tokens blanked.
 */

const enabled = () => __DEV__ && process.env.JEST_WORKER_ID == null;

function pathOf(url: string): string {
  return url.replace(/^[a-z]+:\/\/[^/]+/i, '');
}

function header(headers: Record<string, string>, name: string): string | undefined {
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
  return key ? headers[key] : undefined;
}

/** The one-line summary of a call, e.g. `[api] POST /api/v1/auth/login → 401 INVALID_CREDENTIALS 312ms requestId=…`. */
export function apiLogLine(exchange: ApiExchange): string {
  const body = (exchange.responseBody ?? null) as { code?: unknown; requestId?: unknown } | null;
  const failed = exchange.status === 0 || exchange.status >= 400;
  const code = failed && typeof body?.code === 'string' ? ` ${body.code}` : '';
  const requestId =
    header(exchange.responseHeaders, 'x-request-id') ??
    (typeof body?.requestId === 'string' ? body.requestId : undefined);
  return [
    `[api] ${exchange.method} ${pathOf(exchange.url)} → ${exchange.status}${code}`,
    `${exchange.duration}ms`,
    requestId ? `requestId=${requestId}` : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Metro's console without Reactotron's copy (saved in connect-reactotron.ts): Reactotron already
 * shows every call in full, so an [api] line there would only repeat it.
 */
function metroLog(line: string): void {
  const log = (globalThis as { __nverMetroLog?: (...args: unknown[]) => void }).__nverMetroLog;
  (log ?? console.log)(line);
}

export function logApiLine(exchange: ApiExchange): void {
  if (!enabled()) return;
  metroLog(apiLogLine(exchange));
  const failed = exchange.status === 0 || exchange.status >= 400;
  if (failed && exchange.responseBody != null) {
    metroLog(`[api]   ${JSON.stringify(redactBody(exchange.responseBody, 'response'))}`);
  }
}

export function logScreen(pathname: string, params?: Record<string, unknown>): void {
  if (!enabled()) return;
  const shown = params && Object.keys(params).length ? ` ${JSON.stringify(redactBody(params))}` : '';
  console.log(`[screen] ${pathname}${shown}`);
}

let crashLoggerInstalled = false;

/** Logs an uncaught JavaScript error with its stack, then hands it on to React Native as before. */
export function installCrashLogger(): void {
  if (!enabled() || crashLoggerInstalled) return;
  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!errorUtils) return;
  crashLoggerInstalled = true;
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    const e = error as { name?: string; message?: string; stack?: string };
    console.log(`[crash] ${isFatal ? 'fatal ' : ''}${e?.name ?? 'Error'}: ${e?.message ?? String(error)}`);
    if (e?.stack) console.log(`[crash]   ${e.stack.split('\n').slice(0, 8).join('\n[crash]   ')}`);
    previous(error, isFatal);
  });
}

type ErrorUtilsLike = {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
};
