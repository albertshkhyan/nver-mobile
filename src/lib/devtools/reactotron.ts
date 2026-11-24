import type { ApiExchange } from '@/lib/devtools/log-api';

/** Web has no Reactotron connection. The native file does the work. */
export function initReactotron(): void {}

export function reportApiExchange(_exchange: ApiExchange): void {}
