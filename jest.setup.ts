import { jest } from '@jest/globals';
/* Test setup — mocks of native modules for unit and component tests. Not part of the app. */

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// Secure storage in memory.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    deleteItemAsync: jest.fn(async (k: string) => void store.delete(k)),
    __store: store,
  };
});

// Online unless a test says otherwise.
jest.mock('expo-network', () => ({
  useNetworkState: jest.fn(() => ({ isConnected: true, isInternetReachable: true })),
}));

process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
