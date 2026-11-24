import { describe, expect, it } from '@jest/globals';
import { ApiError } from '@/lib/api/client';
import {
  AuthText,
  checkEmail,
  checkFullName,
  checkLoginFields,
  checkNewPassword,
  failedFields,
} from '@/lib/auth-form';

describe('field checks (T-00-09, T-00-10, T-00-11; F-00 BR-25)', () => {
  it('e-mail: empty, wrong form, right form', () => {
    expect(checkEmail('')).toBe(AuthText.emailEmpty);
    expect(checkEmail('   ')).toBe(AuthText.emailEmpty);
    expect(checkEmail('anna.petrosyan@')).toBe(AuthText.emailInvalid);
    expect(checkEmail('anna@example')).toBe(AuthText.emailInvalid);
    expect(checkEmail(' Anna@Example.com ')).toBeUndefined();
  });

  it('login: each empty field has its own text; an e-mail in a wrong form its own text', () => {
    expect(checkLoginFields('', '')).toEqual({
      email: AuthText.emailEmpty,
      password: AuthText.passwordLoginEmpty,
    });
    expect(checkLoginFields('anna@', 'x')).toEqual({ email: AuthText.emailInvalid, password: undefined });
    expect(checkLoginFields('anna@example.com', 'x')).toEqual({ email: undefined, password: undefined });
  });

  it('full name of only spaces counts as empty', () => {
    expect(checkFullName('   ')).toBe(AuthText.fullNameEmpty);
    expect(checkFullName(' Anna ')).toBeUndefined();
  });

  it('new password: empty and shorter than 8', () => {
    expect(checkNewPassword('')).toBe(AuthText.passwordEmpty);
    expect(checkNewPassword('1234567')).toBe(AuthText.passwordShort);
    expect(checkNewPassword('12345678')).toBeUndefined();
  });

  it('reads the refused fields of VALIDATION_FAILED in both common shapes', () => {
    expect(failedFields(new ApiError(400, 'VALIDATION_FAILED', [{ field: 'email' }, { property: 'password' }]))).toEqual([
      'email',
      'password',
    ]);
    expect(failedFields(new ApiError(400, 'VALIDATION_FAILED', { fullName: ['empty'] }))).toEqual(['fullName']);
    expect(failedFields(new ApiError(409, 'EMAIL_ALREADY_REGISTERED'))).toEqual([]);
    expect(failedFields(new Error('x'))).toEqual([]);
  });
});
