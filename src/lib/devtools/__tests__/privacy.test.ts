import { describe, expect, it } from '@jest/globals';

import { REDACTED, redactBody, redactHeaders } from '@/lib/devtools/privacy';

describe('devtools privacy', () => {
  it('blanks out passwords, codes and tokens, at any depth, and keeps the rest', () => {
    expect(
      redactBody({
        email: 'anna@example.com',
        password: 'secret123',
        newPassword: 'x',
        currentPassword: 'y',
        code: '123456',
        refreshToken: 'r',
        user: { fullName: 'Anna', accessToken: 'a' },
        items: [{ id: '1', code: '9' }],
      }),
    ).toEqual({
      email: 'anna@example.com',
      password: REDACTED,
      newPassword: REDACTED,
      currentPassword: REDACTED,
      code: REDACTED,
      refreshToken: REDACTED,
      user: { fullName: 'Anna', accessToken: REDACTED },
      items: [{ id: '1', code: REDACTED }],
    });
  });

  it('keeps the error code of a response readable, and still blanks its tokens', () => {
    expect(
      redactBody({ statusCode: 400, code: 'CODE_WRONG', accessToken: 'a' }, 'response'),
    ).toEqual({ statusCode: 400, code: 'CODE_WRONG', accessToken: REDACTED });
  });

  it('blanks out the Authorization header', () => {
    expect(redactHeaders({ Authorization: 'Bearer x', Accept: 'application/json' })).toEqual({
      Authorization: REDACTED,
      Accept: 'application/json',
    });
  });
});
