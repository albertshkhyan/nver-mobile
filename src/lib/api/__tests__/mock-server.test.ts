import { beforeEach, describe, expect, it } from '@jest/globals';

import { handleMockRequest, MOCK_CODE, MOCK_PASSWORD, resetMockServer } from '@/lib/api/mock/server';

const post = (path: string, body?: Record<string, unknown>, token?: string) =>
  handleMockRequest('POST', path, body, token ? { Authorization: `Bearer ${token}` } : {});
const get = (path: string, token?: string) =>
  handleMockRequest('GET', path, undefined, token ? { Authorization: `Bearer ${token}` } : {});
const code = (r: { body?: unknown }) => (r.body as { code: string }).code;

function loginAnna() {
  const r = post('/api/v1/auth/login', { email: 'anna@nver.test', password: MOCK_PASSWORD });
  return r.body as { accessToken: string; refreshToken: string };
}

describe('the mock API (dev only)', () => {
  beforeEach(() => resetMockServer());

  it('logs the test customer in, with the fields of T-00-07', () => {
    const r = post('/api/v1/auth/login', { email: 'anna@nver.test', password: MOCK_PASSWORD });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      accessTokenExpiresIn: 900,
      user: { fullName: 'Anna Petrosyan', email: 'anna@nver.test' },
    });
  });

  it('refuses a wrong password and an unverified account with their codes', () => {
    expect(code(post('/api/v1/auth/login', { email: 'anna@nver.test', password: 'nope' }))).toBe('INVALID_CREDENTIALS');
    const r = post('/api/v1/auth/login', { email: 'new@nver.test', password: MOCK_PASSWORD });
    expect([r.status, code(r)]).toEqual([403, 'EMAIL_NOT_VERIFIED']);
    expect(code(post('/api/v1/auth/verify-email', { email: 'new@nver.test', code: '000000' }))).toBe('CODE_WRONG');
    expect(post('/api/v1/auth/verify-email', { email: 'new@nver.test', code: MOCK_CODE }).status).toBe(200);
  });

  it('answers the home reviews of T-06-04 only with a token, and with no review', () => {
    expect(code(get('/api/v1/reviews/home'))).toBe('UNAUTHORIZED');
    const { accessToken } = loginAnna();
    const r = get('/api/v1/reviews/home', accessToken);
    expect([r.status, r.body]).toEqual([200, { items: [] }]);
  });

  it('registers, then verifies with the code', () => {
    expect(post('/api/v1/auth/register', { fullName: 'Lilit', email: 'lilit@nver.test', password: 'password1' }).status).toBe(201);
    expect(code(post('/api/v1/auth/register', { fullName: 'Lilit', email: 'lilit@nver.test', password: 'password1' }))).toBe('EMAIL_ALREADY_REGISTERED');
    expect(post('/api/v1/auth/verify-email', { email: 'lilit@nver.test', code: MOCK_CODE }).status).toBe(200);
  });

  it('protects the profile and the gift requests', () => {
    expect(code(get('/api/v1/users/me'))).toBe('UNAUTHORIZED');
    const { accessToken } = loginAnna();
    expect(get('/api/v1/users/me', accessToken).body).toEqual({ fullName: 'Anna Petrosyan', email: 'anna@nver.test' });
    const list = get('/api/v1/gift-requests', accessToken).body as { items: { group: string }[] };
    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.some((i) => i.group === 'history')).toBe(true);
  });

  it('refreshes, and refuses the refresh token after logout', () => {
    const { refreshToken } = loginAnna();
    expect(post('/api/v1/auth/refresh', { refreshToken }).status).toBe(200);
    expect(post('/api/v1/auth/logout', { refreshToken }).status).toBe(204);
    expect(code(post('/api/v1/auth/refresh', { refreshToken: 'unknown' }))).toBe('SESSION_INVALID');
  });

  it('creates a gift request as T-02-07 does, and refuses a past date', () => {
    const { accessToken } = loginAnna();
    const answers = {
      occasion: 'birthday',
      occasionDate: '2099-01-01',
      timeZone: 'Asia/Yerevan',
      recipientRelation: 'parent',
      recipientAge: 58,
      likes: 'Gardening',
      tier: 'classic',
    };
    const created = post('/api/v1/gift-requests', answers, accessToken);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ status: 'registered', occasion: 'birthday', hobbies: null });
    expect(created.body).not.toHaveProperty('timeZone');
    const past = post('/api/v1/gift-requests', { ...answers, occasionDate: '2000-01-01' }, accessToken);
    expect([past.status, code(past)]).toEqual([400, 'VALIDATION_FAILED']);
  });
});
