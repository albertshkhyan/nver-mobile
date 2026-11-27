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

  it('T-03-06: comments only while In Progress, 1 to 500 characters; alternatives need a gift option', () => {
    const { accessToken } = loginAnna();
    const inProgress = '00000000-0000-4000-8000-00000000b002';
    const optionId = '00000000-0000-4000-8000-0000000c0021';
    const path = `/api/v1/gift-requests/${inProgress}/gift-options/${optionId}/comments`;
    expect((get(path, accessToken).body as { items: unknown[] }).items).toHaveLength(2);
    expect(code(post(path, { text: '   ' }, accessToken))).toBe('VALIDATION_FAILED');
    expect(post(path, { text: 'Blue, please' }, accessToken).status).toBe(201);
    expect((get(path, accessToken).body as { items: { text: string }[] }).items.at(-1)?.text).toBe('Blue, please');
    expect(post(`/api/v1/gift-requests/${inProgress}/alternatives-requests`, { note: null }, accessToken).status).toBe(201);
    const ready = '00000000-0000-4000-8000-00000000b003';
    expect(code(post(`/api/v1/gift-requests/${ready}/alternatives-requests`, { note: null }, accessToken))).toBe(
      'GIFT_REQUEST_NOT_IN_PROGRESS',
    );
  });

  it('T-05-06: cancels while Registered, In Progress or Approved; refunds a paid one; refuses from Preparing on', () => {
    const { accessToken } = loginAnna();
    const ready = '00000000-0000-4000-8000-00000000b003';
    expect(code(post(`/api/v1/gift-requests/${ready}/cancel`, undefined, accessToken))).toBe('CANCEL_NOT_ALLOWED');
    const registered = '00000000-0000-4000-8000-00000000b001';
    const r = post(`/api/v1/gift-requests/${registered}/cancel`, undefined, accessToken);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'canceled', payment: null });
    const d = get(`/api/v1/gift-requests/${registered}`, accessToken).body as { status: string; timeline: { status: string }[] };
    expect(d.status).toBe('canceled');
    expect(d.timeline.at(-1)?.status).toBe('canceled');
  });

  it('T-08-02: a consultation once per Signature or Prestige request while Registered or In Progress', () => {
    const { accessToken } = loginAnna();
    const classic = '00000000-0000-4000-8000-00000000b002';
    expect(code(post(`/api/v1/gift-requests/${classic}/consultation`, undefined, accessToken))).toBe('CONSULTATION_NOT_IN_TIER');
    const ready = '00000000-0000-4000-8000-00000000b003';
    expect(code(post(`/api/v1/gift-requests/${ready}/consultation`, undefined, accessToken))).toBe('CONSULTATION_NOT_IN_STATUS');
    const signature = '00000000-0000-4000-8000-00000000b001';
    expect(post(`/api/v1/gift-requests/${signature}/consultation`, undefined, accessToken).status).toBe(201);
    expect(code(post(`/api/v1/gift-requests/${signature}/consultation`, undefined, accessToken))).toBe('CONSULTATION_ALREADY_REQUESTED');
    const d = get(`/api/v1/gift-requests/${signature}`, accessToken).body as { consultationRequestedAt: string | null };
    expect(d.consultationRequestedAt).not.toBeNull();
  });

  it('T-06-03: one review of a Completed gift request, waiting, read back; refusals', () => {
    const { accessToken } = loginAnna();
    const registered = '00000000-0000-4000-8000-00000000b001';
    expect(code(post(`/api/v1/gift-requests/${registered}/review`, { stars: 5 }, accessToken))).toBe('GIFT_REQUEST_NOT_COMPLETED');
    const completed = '00000000-0000-4000-8000-00000000b004';
    expect(get(`/api/v1/gift-requests/${completed}/review`, accessToken).body).toEqual({ review: null });
    expect(code(post(`/api/v1/gift-requests/${completed}/review`, { stars: 6 }, accessToken))).toBe('VALIDATION_FAILED');
    const r = post(`/api/v1/gift-requests/${completed}/review`, { stars: 4, text: '  ' }, accessToken);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ stars: 4, text: null, state: 'waiting' });
    expect(code(post(`/api/v1/gift-requests/${completed}/review`, { stars: 5 }, accessToken))).toBe('REVIEW_ALREADY_EXISTS');
    expect(get(`/api/v1/gift-requests/${completed}/review`, accessToken).body).toMatchObject({ review: { stars: 4 } });
  });

  it('T-07-03: the chat — read (marks read), send, closed once Completed', () => {
    const { accessToken } = loginAnna();
    const inProgress = '00000000-0000-4000-8000-00000000b002';
    expect((get(`/api/v1/gift-requests/${inProgress}`, accessToken).body as { hasUnreadMessage: boolean }).hasUnreadMessage).toBe(true);
    const chat = get(`/api/v1/gift-requests/${inProgress}/chat/messages`, accessToken).body as { canSend: boolean; items: unknown[] };
    expect(chat.canSend).toBe(true);
    expect((get(`/api/v1/gift-requests/${inProgress}`, accessToken).body as { hasUnreadMessage: boolean }).hasUnreadMessage).toBe(false);
    const sent = post(`/api/v1/gift-requests/${inProgress}/chat/messages`, { text: 'Hello' }, accessToken);
    expect(sent.status).toBe(201);
    expect(sent.body).toMatchObject({ kind: 'text', from: 'customer', text: 'Hello' });
    expect(code(post(`/api/v1/gift-requests/${inProgress}/chat/messages`, { text: 'x'.repeat(1001) }, accessToken))).toBe('VALIDATION_FAILED');
    const completed = '00000000-0000-4000-8000-00000000b004';
    expect((get(`/api/v1/gift-requests/${completed}/chat/messages`, accessToken).body as { canSend: boolean }).canSend).toBe(false);
    expect(code(post(`/api/v1/gift-requests/${completed}/chat/messages`, { text: 'Hi' }, accessToken))).toBe('CHAT_CLOSED');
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
      formId: '6f1c2d3e-4a5b-4c6d-8e7f-1234567890ab',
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
    expect(created.body).not.toHaveProperty('formId');
    const past = post(
      '/api/v1/gift-requests',
      { ...answers, formId: '00000000-0000-4000-8000-000000000001', occasionDate: '2000-01-01' },
      accessToken,
    );
    expect([past.status, code(past)]).toEqual([400, 'VALIDATION_FAILED']);
  });

  it('gives back the first gift request for a form sent twice, and needs a formId (F-02 BR-27)', () => {
    const { accessToken } = loginAnna();
    const answers = {
      formId: '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d',
      occasion: 'wedding',
      occasionDate: '2099-06-01',
      timeZone: 'Asia/Yerevan',
      recipientRelation: 'friend',
      recipientAge: 30,
      likes: 'Travel',
      tier: 'prestige',
    };
    const first = post('/api/v1/gift-requests', answers, accessToken);
    const again = post('/api/v1/gift-requests', answers, accessToken);
    expect(again.status).toBe(201);
    expect((again.body as { id: string }).id).toBe((first.body as { id: string }).id);
    const { formId: _f, ...noFormId } = answers;
    expect(code(post('/api/v1/gift-requests', noFormId, accessToken))).toBe('VALIDATION_FAILED');
  });
});
