import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

/**
 * The customer's login (T-00-09, T-00-10; Backend T-00-06, T-00-07).
 *
 * The refreshToken stays the same until logout and is kept in the secure storage of the phone;
 * the accessToken (900 s by default) is kept in memory only. A customer is logged in while a
 * refreshToken is stored (F-00 BR-16: a login holds until the person logs out).
 * Tokens are never logged.
 */
const REFRESH_TOKEN_KEY = 'nver.auth.refreshToken';

type Session = {
  refreshToken: string | null;
  accessToken: string | null;
};

let session: Session = { refreshToken: null, accessToken: null };
/** True once this run of the app has had a login (loaded or started). */
let hadSession = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

/** Reads the stored login once, before the first screen is chosen. */
export async function loadSession(): Promise<void> {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  session = { refreshToken, accessToken: null };
  hadSession ||= refreshToken !== null;
  emit();
}

/** After the right code (verify-email) or a login: keep both tokens. */
export async function startSession(tokens: { accessToken: string; refreshToken: string }) {
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
  session = { refreshToken: tokens.refreshToken, accessToken: tokens.accessToken };
  hadSession = true;
  emit();
}

/** A new access token from refresh. */
export function setAccessToken(accessToken: string) {
  session = { ...session, accessToken };
}

/** The login has ended (refresh answered SESSION_INVALID): the login screen opens. */
export async function endSession() {
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  session = { refreshToken: null, accessToken: null };
  emit();
}

export function getSession(): Readonly<Session> {
  return session;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useIsLoggedIn(): boolean {
  return useSyncExternalStore(subscribe, () => session.refreshToken !== null);
}

/**
 * Whether this run of the app has had a login. The intro screens are only for a person who has
 * not logged in: after "Log out" the login screen opens, not the intro (T-01-12, T-01-07).
 */
export function useHadSession(): boolean {
  return useSyncExternalStore(subscribe, () => hadSession);
}
