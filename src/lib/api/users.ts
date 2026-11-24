import { get, post } from './client';

/** GET /api/v1/users/me — the Backend Result of T-01-06. */
export type Me = { fullName: string; email: string };

export const getMe = () => get<Me>('/api/v1/users/me');

/** PATCH /api/v1/users/me — the name only; 200 and the profile. */
export const updateName = (fullName: string) =>
  post<Me>('/api/v1/users/me', { method: 'PATCH', auth: true, body: { fullName } });

/** POST /api/v1/users/me/password — 204. This device stays logged in with its tokens. */
export const changePassword = (body: { currentPassword: string; newPassword: string }) =>
  post<void>('/api/v1/users/me/password', { auth: true, body });
