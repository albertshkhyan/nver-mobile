import { useNetworkState } from 'expo-network';

import type { ScreenState } from '@/components/standard-state';

export type ScreenRequest = {
  /** A request of the screen is running. */
  isLoading: boolean;
  /**
   * The request failed, or the server refused it with no text of its own on this screen
   * (including the general limit of 120 requests a minute). A refusal that the screen shows
   * with its own text — under a field, say — is handled by the screen and not passed here.
   */
  error?: unknown;
};

/**
 * Picks the standard state of a screen (T-01-08): "No internet connection" when the phone has
 * no connection, the loading state while a request runs, "Something went wrong — try again"
 * when it failed.
 */
export function useScreenState({ isLoading, error }: ScreenRequest): ScreenState {
  const network = useNetworkState();
  const offline = network.isConnected === false || network.isInternetReachable === false;

  if (offline) return 'offline';
  if (isLoading) return 'loading';
  if (error != null) return 'failed';
  return 'ready';
}
