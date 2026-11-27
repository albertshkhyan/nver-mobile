import { post } from '@/lib/api/client';

/**
 * The phone's FCM token for push notifications (the Backend Result of T-09-02). Both answer 204.
 * PUT once the customer allowed push notifications, after every login and whenever FCM gives a
 * new token; the same token again changes nothing. Refusals: 400 VALIDATION_FAILED.
 */
export function registerPushDevice(token: string, platform: 'ios' | 'android'): Promise<void> {
  return post<void>('/api/v1/push/device', { method: 'PUT', auth: true, body: { token, platform } });
}

/** DELETE /api/v1/push/device — the phone gives the token back (before logging out). */
export function unregisterPushDevice(token: string): Promise<void> {
  return post<void>('/api/v1/push/device', { method: 'DELETE', auth: true, body: { token } });
}
