import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { useNetworkState } from 'expo-network';

import { FAILED_STATE_MS, MAX_RETRY_AFTER_MS, failedStateDuration, useRequest } from '@/hooks/use-request';
import { ApiError } from '@/lib/api/client';

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('recovery from "Something went wrong — try again"', () => {
  it('gives the screen back after the pause, without sending again', async () => {
    const { result } = await renderHook(() => useRequest());
    await act(async () => result.current.fail(new ApiError(500, 'INTERNAL')));
    expect(result.current.state).toBe('failed');
    await act(async () => jest.advanceTimersByTime(FAILED_STATE_MS));
    expect(result.current.state).toBe('ready');
  });

  it('429 waits for Retry-After, within the limit', async () => {
    expect(failedStateDuration(new ApiError(429, 'TOO_MANY_REQUESTS', undefined, 10))).toBe(10_000);
    expect(failedStateDuration(new ApiError(429, 'TOO_MANY_REQUESTS', undefined, 1))).toBe(FAILED_STATE_MS);
    expect(failedStateDuration(new ApiError(429, 'TOO_MANY_REQUESTS', undefined, 3600))).toBe(MAX_RETRY_AFTER_MS);

    const { result } = await renderHook(() => useRequest());
    await act(async () => result.current.fail(new ApiError(429, 'TOO_MANY_REQUESTS', undefined, 10)));
    await act(async () => jest.advanceTimersByTime(9_000));
    expect(result.current.state).toBe('failed');
    await act(async () => jest.advanceTimersByTime(1_000));
    expect(result.current.state).toBe('ready');
  });

  it('offline shows "No internet connection" and the screen returns when the phone is online', async () => {
    const network = jest.mocked(useNetworkState);
    network.mockReturnValue({ isConnected: false, isInternetReachable: false });
    const { result, rerender } = await renderHook(() => useRequest());
    expect(result.current.state).toBe('offline');
    network.mockReturnValue({ isConnected: true, isInternetReachable: true });
    await rerender({});
    expect(result.current.state).toBe('ready');
  });
});

describe('duplicate submissions', () => {
  it('a second submit while the first runs is ignored', async () => {
    const { result } = await renderHook(() => useRequest());
    let finish = () => {};
    const action = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    await act(async () => {
      result.current.submit(action);
      result.current.submit(action);
    });
    expect(action).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await act(async () => result.current.submit(action));
    expect(action).toHaveBeenCalledTimes(2);
  });
});
