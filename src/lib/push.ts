import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Alert, PermissionsAndroid, Platform, Share, TurboModuleRegistry } from 'react-native';

import { USE_MOCK_API } from '@/lib/api/client';
import { registerPushDevice, unregisterPushDevice } from '@/lib/api/push';

/**
 * Push notifications (T-09-04) through Firebase Cloud Messaging (Backend T-09-02).
 *
 * - The question: the phone's own, asked once on this phone, the first time a logged-in customer
 *   reaches the home screen (F-09 BR-7, BR-21). Whether it is asked again after logging out and in,
 *   or after installing again, is not decided on the card — raised with the PM; for now once per
 *   install.
 * - Allowed: the FCM token goes to the server (PUT /api/v1/push/device) then, after every login,
 *   and whenever FCM gives a new one.
 * - A tap opens the request details of data.giftRequestId (BR-6), also for "Chat message".
 *
 * Firebase is native: Expo Go, the web, the mock and a build without the Firebase config files
 * have no push notifications — every function here then does nothing.
 */

const ASKED_KEY = 'nver.push.asked';

/** The native module of @react-native-firebase/app (its APP_NATIVE_MODULE). */
const FIREBASE_NATIVE_MODULE = 'NativeRNFBTurboApp';

type Messaging = ReturnType<typeof import('@react-native-firebase/messaging').getMessaging>;

let cached: Messaging | null | undefined;

/** Firebase Messaging of this build, or null where there is none. */
export function messaging(): Messaging | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS === 'web' || USE_MOCK_API) return cached;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return cached; // Expo Go
  // No Firebase native module (Expo Go, a build without the config files): requiring the package
  // would throw while it loads, which React Native reports as a fatal error even inside try.
  if (!TurboModuleRegistry.get(FIREBASE_NATIVE_MODULE)) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getApp } = require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
    getApp(); // throws when the build has no Firebase config
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getMessaging } = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
    cached = getMessaging();
  } catch {
    cached = null;
  }
  return cached;
}

const platform = () => (Platform.OS === 'ios' ? 'ios' : 'android') as 'ios' | 'android';

/**
 * Development builds: the FCM token in the Metro log, so a test push can be sent to this phone
 * from the Firebase console ("Send test message"). The API log blanks it like every token.
 */
function logToken(token: string): void {
  if (!__DEV__ || process.env.JEST_WORKER_ID != null) return;
  console.log(`[push] FCM token ${token}`);
  showTokenOnce(token);
}

// TEMPORARY (testing T-09-04): an alert with the token, once per app start, whose button opens
// the share sheet — its "Copy" puts the token on the clipboard. Remove before merging.
let tokenShown = false;
function showTokenOnce(token: string): void {
  if (tokenShown) return;
  tokenShown = true;
  Alert.alert('FCM token (dev)', token, [
    { text: 'Close', style: 'cancel' },
    { text: 'Copy token', onPress: () => void Share.share({ message: token }).catch(() => undefined) },
  ]);
}

/** Gives the token to the server (PUT /api/v1/push/device). */
async function sendToken(token: string): Promise<void> {
  logToken(token);
  await registerPushDevice(token, platform());
}

/** Whether the customer allowed push notifications on this phone. */
async function allowed(m: Messaging): Promise<boolean> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { AuthorizationStatus, hasPermission } = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
  const status = await hasPermission(m);
  return status === AuthorizationStatus.AUTHORIZED || status === AuthorizationStatus.PROVISIONAL;
}

/** Gives this phone's FCM token to the server; a failure is dropped (a push is then not sent). */
export async function registerThisPhone(): Promise<void> {
  const m = messaging();
  if (!m || !(await allowed(m))) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getToken } = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
    await sendToken(await getToken(m));
  } catch {
    // No push for this phone until the next login or the next token.
  }
}

/**
 * The first time a logged-in customer reaches the home screen: the phone's question, once. On a
 * yes the token goes to the server; on a no nothing is sent to them, by push or by e-mail.
 */
export async function askOnce(): Promise<void> {
  const m = messaging();
  if (!m) return;
  if ((await SecureStore.getItemAsync(ASKED_KEY)) !== null) return;
  await SecureStore.setItemAsync(ASKED_KEY, new Date().toISOString());
  try {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestPermission } = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
    await requestPermission(m);
  } catch {
    return;
  }
  await registerThisPhone();
}

/** Before logging out: the phone gives its token back, so the next person gets no pushes. */
export async function unregisterThisPhone(): Promise<void> {
  const m = messaging();
  if (!m) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getToken } = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
    await unregisterPushDevice(await getToken(m));
  } catch {
    // The server stops the pushes of a login at logout anyway (T-09-02).
  }
}

/** The gift request a push notification is about (data.giftRequestId), or null. */
export function giftRequestOf(message: { data?: Record<string, unknown> } | null | undefined): string | null {
  const id = message?.data?.giftRequestId;
  return typeof id === 'string' && id ? id : null;
}

/**
 * While the app runs: a new FCM token goes to the server, and a tap on a push notification —
 * with the app in the background or closed — calls `open` with its gift request.
 * Returns the function that stops listening.
 */
export function listenForPushes(open: (giftRequestId: string) => void): () => void {
  const m = messaging();
  if (!m) return () => undefined;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fm = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
  const offToken = fm.onTokenRefresh(m, (token) => {
    sendToken(token).catch(() => undefined);
  });
  // Development builds: a push that arrives while the app is open shows no notification (the card
  // asks for none); the log line shows that it arrived.
  const offMessage =
    __DEV__ && process.env.JEST_WORKER_ID == null
      ? fm.onMessage(m, async (message) => {
          console.log(`[push] received while open ${JSON.stringify({ notification: message.notification, data: message.data })}`);
        })
      : () => undefined;
  const offOpened = fm.onNotificationOpenedApp(m, (message) => {
    const id = giftRequestOf(message);
    if (id) open(id);
  });
  fm.getInitialNotification(m)
    .then((message) => {
      const id = giftRequestOf(message);
      if (id) open(id);
    })
    .catch(() => undefined);
  return () => {
    offToken();
    offMessage();
    offOpened();
  };
}
