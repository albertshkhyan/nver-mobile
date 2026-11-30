import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
}));
const mockEnv = { executionEnvironment: 'bare' };
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: mockEnv,
  ExecutionEnvironment: { StoreClient: 'storeClient', Bare: 'bare' },
}));
jest.mock('@/lib/api/client', () => ({ USE_MOCK_API: false }));
jest.mock('@/lib/api/push', () => ({ registerPushDevice: jest.fn(), unregisterPushDevice: jest.fn() }));
// Loose mocks: each test sets what Firebase answers.
type AnyFn = (...args: unknown[]) => unknown;
const mockFm = {
  AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2, DENIED: 0 },
  getMessaging: jest.fn<AnyFn>(() => ({})),
  hasPermission: jest.fn<AnyFn>(),
  requestPermission: jest.fn<AnyFn>(),
  getToken: jest.fn<AnyFn>(async () => 'fcm-token'),
  onTokenRefresh: jest.fn<AnyFn>(() => () => undefined),
  onNotificationOpenedApp: jest.fn<AnyFn>(() => () => undefined),
  getInitialNotification: jest.fn<AnyFn>(async () => null),
};
jest.mock('@react-native-firebase/messaging', () => mockFm);
jest.mock('@react-native-firebase/app', () => ({ getApp: jest.fn() }));

type Push = typeof import('@/lib/push');
let push: Push;
let api: { registerPushDevice: jest.Mock<AnyFn>; unregisterPushDevice: jest.Mock<AnyFn> };
let nativeFirebase: boolean;

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  mockStore.clear();
  mockEnv.executionEnvironment = 'bare';
  nativeFirebase = true;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TurboModuleRegistry } = require('react-native') as typeof import('react-native');
  jest
    .spyOn(TurboModuleRegistry, 'get')
    .mockImplementation(((name: string) => (name === 'NativeRNFBTurboApp' && nativeFirebase ? {} : null)) as never);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  push = require('@/lib/push');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  api = require('@/lib/api/push');
  api.registerPushDevice.mockImplementation(async () => undefined);
});

describe('T-09-04 push notifications', () => {
  it('the question is asked once on this phone; allowed → the token goes to the server', async () => {
    mockFm.hasPermission.mockImplementation(async () => 1);
    await push.askOnce();
    await push.askOnce();
    expect(mockFm.requestPermission).toHaveBeenCalledTimes(1);
    expect(api.registerPushDevice).toHaveBeenCalledWith('fcm-token', expect.stringMatching(/ios|android/));
  });

  it('refused → nothing goes to the server', async () => {
    mockFm.hasPermission.mockImplementation(async () => 0);
    await push.askOnce();
    expect(mockFm.requestPermission).toHaveBeenCalledTimes(1);
    expect(api.registerPushDevice).not.toHaveBeenCalled();
  });

  it('Expo Go has no push notifications: nothing is asked', async () => {
    mockEnv.executionEnvironment = 'storeClient';
    await push.askOnce();
    expect(push.messaging()).toBeNull();
    expect(mockFm.requestPermission).not.toHaveBeenCalled();
  });

  it('no Firebase native module (Expo Go, a build without the config files): Firebase is not loaded, nothing is asked', async () => {
    nativeFirebase = false;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('@react-native-firebase/app') as { getApp: jest.Mock<AnyFn> };
    await push.askOnce();
    await push.registerThisPhone();
    expect(push.messaging()).toBeNull();
    expect(app.getApp).not.toHaveBeenCalled();
    expect(mockFm.getMessaging).not.toHaveBeenCalled();
    expect(mockFm.requestPermission).not.toHaveBeenCalled();
    expect(api.registerPushDevice).not.toHaveBeenCalled();
  });

  it('a tap opens the gift request of data.giftRequestId; a new token goes to the server', async () => {
    const open = jest.fn();
    let opened: ((m: unknown) => void) | undefined;
    let refreshed: ((t: string) => void) | undefined;
    mockFm.onNotificationOpenedApp.mockImplementation((_m, cb) => ((opened = cb as (m: unknown) => void), () => undefined));
    mockFm.onTokenRefresh.mockImplementation((_m, cb) => ((refreshed = cb as (t: string) => void), () => undefined));
    push.listenForPushes(open);
    opened?.({ data: { type: 'chat_message', giftRequestId: 'req-7' } });
    expect(open).toHaveBeenCalledWith('req-7');
    refreshed?.('new-token');
    expect(api.registerPushDevice).toHaveBeenCalledWith('new-token', expect.any(String));
  });

  it('a push opened the app from closed → its gift request opens', async () => {
    const open = jest.fn();
    mockFm.getInitialNotification.mockImplementation(async () => ({ data: { type: 'status', status: 'preparing', giftRequestId: 'req-3' } }));
    push.listenForPushes(open);
    await new Promise((r) => setTimeout(r, 0));
    expect(open).toHaveBeenCalledWith('req-3');
  });

  it('giftRequestOf reads data.giftRequestId only', () => {
    expect(push.giftRequestOf({ data: { giftRequestId: 'a' } })).toBe('a');
    expect(push.giftRequestOf({ data: {} })).toBeNull();
    expect(push.giftRequestOf(null)).toBeNull();
  });
});
