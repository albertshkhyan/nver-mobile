import { ApiError, post } from './client';

/** The calls of the account screens, exactly as the Backend Results give them (T-00-06, T-00-07, T-00-08). */

export type LoginResult = {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  user: { id: string; fullName: string; email: string };
};

/** A 200 without the documented tokens is treated as a failed request, not as a login. */
function checkLogin(result: LoginResult): LoginResult {
  if (typeof result?.accessToken !== 'string' || typeof result?.refreshToken !== 'string') {
    throw new ApiError(200, 'UNEXPECTED_RESPONSE');
  }
  return result;
}

// T-00-06 — registration and the e-mail code
export const register = (body: { fullName: string; email: string; password: string }) =>
  post<{ email: string }>('/api/v1/auth/register', { body });

export const resendVerificationCode = (body: { email: string }) =>
  post<{ email: string }>('/api/v1/auth/verification-code/resend', { body });

export const verifyEmail = (body: { email: string; code: string }) =>
  post<LoginResult>('/api/v1/auth/verify-email', { body }).then(checkLogin);

// T-00-07 — login
export const login = (body: { email: string; password: string }) =>
  post<LoginResult>('/api/v1/auth/login', { body }).then(checkLogin);

// T-00-08 — "Forgot password"
export const sendPasswordResetCode = (body: { email: string }) =>
  post<{ email: string }>('/api/v1/auth/password-reset/code', { body });

export const checkPasswordResetCode = (body: { email: string; code: string }) =>
  post<void>('/api/v1/auth/password-reset/check-code', { body });

export const setNewPassword = (body: { email: string; code: string; newPassword: string }) =>
  post<void>('/api/v1/auth/password-reset/new-password', { body });

// T-00-07 — logout: 204, also when repeated or when the token is unknown. No access token needed.
export const logout = (refreshToken: string) =>
  post<void>('/api/v1/auth/logout', { body: { refreshToken } });
