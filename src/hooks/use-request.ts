import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

import { useScreenState } from '@/hooks/use-screen-state';
import { ApiError } from '@/lib/api/client';

/** How long "Something went wrong — try again" stays before the screen comes back. */
export const FAILED_STATE_MS = 4_000;
/** The longest wait taken from Retry-After, so a large value cannot hold the screen. */
export const MAX_RETRY_AFTER_MS = 60_000;

export function failedStateDuration(error: unknown): number {
  const seconds = error instanceof ApiError ? error.retryAfterSeconds : undefined;
  if (!seconds) return FAILED_STATE_MS;
  return Math.min(Math.max(seconds * 1000, FAILED_STATE_MS), MAX_RETRY_AFTER_MS);
}

/**
 * Runs the requests of a screen and gives its standard state (T-01-08): the loading state while
 * a request runs, "Something went wrong — try again" after a refusal the screen has no text for
 * (the screen calls fail(error)), "No internet connection" while the phone is offline.
 *
 * Recovery without a retry control (T-01-08 has none): "Something went wrong — try again" gives
 * the screen back after FAILED_STATE_MS, or after Retry-After for a 429, or at once with the
 * system back on Android. The screen keeps its values in its own state, so the form returns as it
 * was. Nothing is sent again by itself: the person taps the button again.
 */
export function useRequest() {
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const busy = useRef(false);
  const state = useScreenState({ isLoading, error });

  // Give the screen back after the pause.
  useEffect(() => {
    if (error == null) return;
    const timer = setTimeout(() => setError(null), failedStateDuration(error));
    return () => clearTimeout(timer);
  }, [error]);

  // Android back while the error state shows: give the screen back instead of leaving it.
  useEffect(() => {
    if (state !== 'failed') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setError(null);
      return true;
    });
    return () => sub.remove();
  }, [state]);

  const run = useCallback(async <T>(request: () => Promise<T>): Promise<T> => {
    setLoading(true);
    try {
      return await request();
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Starts a submission unless one is already running, so a double tap sends once.
   */
  const submit = useCallback((action: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    action().finally(() => {
      busy.current = false;
    });
  }, []);

  return { state, run, submit, fail: setError as (error: unknown) => void };
}
