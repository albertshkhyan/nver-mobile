import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useScreenState } from '@/hooks/use-screen-state';

/**
 * Loads the data of a screen each time the screen comes into view, and gives its standard state
 * (T-01-08). On a tab screen the bottom bar stays usable in every state, so "Something went wrong
 * — try again" stays until the screen is opened again; nothing is retried by itself.
 * The last data stays shown while the screen loads again.
 * `load` must be a stable function (defined outside the component).
 * `reload()` reads the data again at once, after a change the screen made itself (cancelling a
 * gift request on the request details, T-05-10).
 */
export function useScreenData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [isLoading, setLoading] = useState(true);

  const read = useCallback(() => {
    let active = true;
    setLoading(true);
    setError(null);
    load()
      .then((value) => active && setData(value))
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [load]);

  useFocusEffect(read);

  const reload = useCallback(() => {
    read();
  }, [read]);

  const state = useScreenState({ isLoading: isLoading && data === null, error });
  return { data, state, reload };
}
