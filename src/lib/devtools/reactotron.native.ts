import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';
import Reactotron from 'reactotron-react-native';

import type { ApiExchange } from '@/lib/devtools/log-api';
import { redactBody, redactHeaders } from '@/lib/devtools/privacy';

const DEFAULT_PORT = 9090;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function networkingIgnoreUrls(): RegExp {
  // Metro noise. App API calls are logged by the fetch client as one full row
  // (request, response, status). Ignoring the API host keeps the XHR plugin
  // from adding a second row for the same call.
  const parts = ['symbolicate', 'logs', 'hot-update', 'generate_204'];
  const base = process.env.EXPO_PUBLIC_API_URL;
  if (base) {
    try {
      parts.push(escapeRegExp(new URL(base).host));
    } catch {
      // Keep the Metro ignores when the API URL cannot be parsed.
    }
  }
  return new RegExp(parts.join('|'), 'i');
}

function metroHost(): string | undefined {
  const scriptURL = (NativeModules.SourceCode as { scriptURL?: unknown } | undefined)?.scriptURL;
  if (typeof scriptURL === 'string') {
    const host = scriptURL.split('://')[1]?.split(':')[0];
    if (host) return host;
  }
  const hostUri = Constants.expoConfig?.hostUri;
  return hostUri?.split(':')[0] || undefined;
}

function resolveHost(): string {
  const override = process.env.EXPO_PUBLIC_REACTOTRON_HOST?.trim();
  if (override) return override;
  if (Device.isDevice === false) {
    return Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  }
  return metroHost() ?? 'localhost';
}

function resolvePort(): number {
  const raw = process.env.EXPO_PUBLIC_REACTOTRON_PORT?.trim();
  if (!raw) return DEFAULT_PORT;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return DEFAULT_PORT;
  return port;
}

function queryParams(url: string): Record<string, string> | null {
  const query = url.indexOf('?');
  if (query === -1) return null;
  const params: Record<string, string> = {};
  new URLSearchParams(url.slice(query + 1)).forEach((value, key) => {
    params[key] = value;
  });
  return params;
}

let started = false;

export function initReactotron(): void {
  if (started || !__DEV__) return;
  started = true;
  try {
    Reactotron.configure({
      name: 'Nvér',
      host: resolveHost(),
      port: resolvePort(),
      createSocket: (path) => new WebSocket(path),
    })
      .useReactNative({
        asyncStorage: false,
        networking: { ignoreUrls: networkingIgnoreUrls() },
        errors: true,
        log: true,
        editor: false,
        overlay: false,
        storybook: false,
        devTools: false,
      })
      .connect();
  } catch {
    started = false;
  }
}

export function reportApiExchange(exchange: ApiExchange): void {
  if (!__DEV__) return;
  initReactotron();
  try {
    Reactotron.apiResponse(
      {
        url: exchange.url,
        method: exchange.method,
        // Passwords, codes, tokens and the Authorization header are blanked out.
        data: redactBody(exchange.requestBody ?? null),
        headers: redactHeaders(exchange.requestHeaders),
        params: queryParams(exchange.url),
      },
      {
        // The client types this as string. The desktop app renders an object as a tree,
        // which is what the networking plugin sends for JSON.
        body: redactBody(exchange.responseBody, 'response') as string,
        status: exchange.status,
        headers: redactHeaders(exchange.responseHeaders),
      },
      exchange.duration,
    );
  } catch {
    // A disconnected desktop app must not fail the request.
  }
}
