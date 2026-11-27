import { logApiLine } from './console-log';

/** One API call, in the shape Reactotron shows on its timeline. */
export type ApiExchange = {
  url: string;
  method: string;
  requestHeaders: Record<string, string>;
  requestBody: unknown;
  status: number;
  responseBody: unknown;
  responseHeaders: Record<string, string>;
  duration: number;
};

/**
 * Sends one API call to Reactotron. Dev-only, and a no-op in tests.
 * A missing desktop app must not fail the request.
 */
export function logApiExchange(exchange: ApiExchange): void {
  if (!__DEV__ || process.env.JEST_WORKER_ID != null) return;
  logApiLine(exchange);
  void import('./reactotron')
    .then((mod) => {
      mod.reportApiExchange(exchange);
    })
    .catch(() => {
      // Reactotron is optional.
    });
}
