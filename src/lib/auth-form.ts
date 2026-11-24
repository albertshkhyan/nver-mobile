import { ApiError } from '@/lib/api/client';

/** Field lengths (F-00 BR-24). */
export const MaxLength = {
  fullName: 255,
  email: 254,
  password: 128,
} as const;

export const MIN_PASSWORD_LENGTH = 8;

/** Exact texts of T-00-09, T-00-10 and T-00-11. */
export const AuthText = {
  fullNameEmpty: 'Enter your full name.',
  emailEmpty: 'Enter your e-mail.',
  emailInvalid: 'Enter a valid e-mail address.',
  emailRegistered: 'This e-mail is already registered.',
  emailNoAccount: 'There is no account with this e-mail.',
  passwordEmpty: 'Enter a password.',
  passwordLoginEmpty: 'Enter your password.',
  passwordShort: 'The password must have at least 8 characters.',
  wrongCredentials: 'Wrong e-mail or password.',
  codeWrong: 'Wrong code. Try again.',
  codeNoLongerValid: 'This code no longer works. Send a new code.',
  codeResent: 'A new code was sent to your e-mail.',
  currentPasswordEmpty: 'Enter your current password.',
  newPasswordEmpty: 'Enter a new password.',
  currentPasswordWrong: 'Wrong current password.',
} as const;

// One @, something before it, and a dot in the part after it. The server has the final word.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function checkEmail(email: string): string | undefined {
  const value = email.trim();
  if (!value) return AuthText.emailEmpty;
  if (!EMAIL.test(value)) return AuthText.emailInvalid;
  return undefined;
}

/** The new password of the registration and of "Forgot password". */
export function checkNewPassword(password: string): string | undefined {
  if (!password) return AuthText.passwordEmpty;
  if (password.length < MIN_PASSWORD_LENGTH) return AuthText.passwordShort;
  return undefined;
}

/** A full name of only spaces counts as empty (T-00-09). */
export function checkFullName(fullName: string): string | undefined {
  return fullName.trim() ? undefined : AuthText.fullNameEmpty;
}

/** The login checks before sending (T-00-10; F-00 BR-25 for the e-mail in a wrong form). */
export function checkLoginFields(email: string, password: string) {
  return {
    email: checkEmail(email),
    password: password ? undefined : AuthText.passwordLoginEmpty,
  };
}

/** "Change password" checks before sending (T-01-12): each text only for its field. */
export function checkChangePassword(current: string, next: string) {
  return {
    current: current ? undefined : AuthText.currentPasswordEmpty,
    next: !next
      ? AuthText.newPasswordEmpty
      : next.length < MIN_PASSWORD_LENGTH
        ? AuthText.passwordShort
        : undefined,
  };
}

/**
 * The fields named in the details of 400 VALIDATION_FAILED. Its layout is "not final" in the
 * Backend Results, so the field names are looked for in the common shapes: an object keyed by
 * field, or a list of items with a field or property name.
 */
export function failedFields(error: unknown): string[] {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_FAILED') return [];
  const { details } = error;
  if (Array.isArray(details)) {
    return details
      .map((d) =>
        d && typeof d === 'object'
          ? ((d as Record<string, unknown>).field ?? (d as Record<string, unknown>).property)
          : undefined,
      )
      .filter((f): f is string => typeof f === 'string');
  }
  if (details && typeof details === 'object') return Object.keys(details);
  return [];
}
