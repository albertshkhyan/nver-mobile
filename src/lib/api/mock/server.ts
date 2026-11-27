/**
 * A mock of the Nvér API for development, used while the test server is not available
 * (EXPO_PUBLIC_API_MOCK=1, development builds only — see src/lib/api/client.ts).
 *
 * It answers in the shapes and with the error codes of the Backend Results:
 * T-00-06 (registration, code), T-00-07 (login, refresh, logout), T-00-08 ("Forgot password"),
 * T-01-06 (profile), T-02-07 (create a gift request), T-02-08 (list and details).
 * Its data lives in memory: it starts again from the seed below when the app reloads.
 *
 * Test accounts (password for both: password123):
 *   anna@nver.test   — verified, with gift requests
 *   new@nver.test    — never verified: login answers EMAIL_NOT_VERIFIED and opens the code screen
 * Every e-mail code is 123456.
 */

export const MOCK_PASSWORD = 'password123';
export const MOCK_CODE = '123456';

export type MockResponse = { status: number; body?: unknown; headers?: Record<string, string> };

type User = {
  id: string;
  fullName: string;
  email: string;
  password: string;
  verified: boolean;
};

type GiftRequest = Record<string, unknown> & {
  id: string;
  customerId: string;
  status: string;
  createdAt: string;
};

const PENDING = ['registered', 'in_progress', 'approved', 'preparing', 'ready_for_pickup'];

let seq = 0;
const uuid = () => {
  seq += 1;
  const hex = (Date.now().toString(16) + seq.toString(16).padStart(8, '0')).slice(-12).padStart(12, '0');
  return `00000000-0000-4000-8000-${hex}`;
};

function daysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seedUsers(): Map<string, User> {
  const users: User[] = [
    { id: '00000000-0000-4000-8000-00000000a001', fullName: 'Anna Petrosyan', email: 'anna@nver.test', password: MOCK_PASSWORD, verified: true },
    { id: '00000000-0000-4000-8000-00000000a002', fullName: 'New Customer', email: 'new@nver.test', password: MOCK_PASSWORD, verified: false },
  ];
  return new Map(users.map((u) => [u.email, u]));
}

/** Gift options of the seed gift requests (T-03-05): three to choose from while In Progress, and
 * the paid one marked selected from Approved on (also on the cancelled paid one). The mock keeps
 * no image files, so the app shows the grey image place. */
function seedGiftOptions(): Map<string, Record<string, unknown>[]> {
  const option = (giftRequestId: string, n: number, title: string, priceUsd: number, description: string, selected = false) => {
    const id = `00000000-0000-4000-8000-0000000c${giftRequestId.slice(-3)}${n}`;
    return {
      id,
      title,
      description,
      priceUsd,
      image: { id: `${id}-img`, contentType: 'image/jpeg', sizeBytes: 0, url: `/api/v1/gift-requests/${giftRequestId}/gift-options/${id}/images/${id}-img` },
      selected,
      version: 1,
      createdAt: '2026-11-16T10:00:00.000Z',
      updatedAt: '2026-11-16T10:00:00.000Z',
    };
  };
  const scarf = 'A silk scarf hand-painted with peonies in soft watercolours, in her favourite colours of the garden. It comes in a linen box with a handwritten card and a small bouquet of dried lavender from the same garden.';
  const gr = (n: string) => `00000000-0000-4000-8000-00000000${n}`;
  return new Map([
    [gr('b002'), [
      option(gr('b002'), 1, 'Hand-painted silk scarf and gift box', 1250, scarf),
      option(gr('b002'), 2, 'Porcelain tea set for two', 980, 'Fine bone china with a gold rim, for slow afternoons.'),
      option(gr('b002'), 3, 'Garden tools in a leather roll', 640, 'Five forged tools, oak handles, a roll she can carry.'),
    ]],
    [gr('b003'), [
      option(gr('b003'), 1, 'Espresso machine, brushed steel', 4200, 'A compact machine for the office, with a grinder.', true),
      option(gr('b003'), 2, 'Single-origin coffee subscription', 3600, 'Twelve months of beans from small farms.'),
    ]],
    [gr('b004'), [option(gr('b004'), 1, 'Weekend in Dilijan', 1800, 'Two nights in a forest lodge, for two.', true)]],
    [gr('b005'), [
      option(gr('b005'), 1, 'First editions set', 700, 'Three first editions of her favourite novels.'),
      option(gr('b005'), 2, 'Leather reading journal', 650, 'Hand-stitched, with her initials.', true),
    ]],
  ]);
}

/** Two comments on the first gift option of the In Progress seed request, as in Figma 178:2812. */
function seedComments(): Map<string, Record<string, unknown>[]> {
  return new Map([
    ['00000000-0000-4000-8000-0000000c0021', [
      { id: '00000000-0000-4000-8000-00000000d001', text: 'Could the scarf be in blue instead of pink?', createdAt: '2026-11-22T14:40:00.000Z' },
      { id: '00000000-0000-4000-8000-00000000d002', text: 'A smaller box would be better, she has little space.', createdAt: '2026-11-23T05:12:00.000Z' },
    ]],
  ]);
}

function seedGiftRequests(): GiftRequest[] {
  const anna = '00000000-0000-4000-8000-00000000a001';
  const base = {
    customerId: anna,
    occasionOther: null,
    recipientRelationOther: null,
    recipientGender: null,
    hobbies: null,
    avoid: null,
    inspirationText: null,
    inspirationLinks: [],
    photos: [],
    hasUnreadMessage: false,
    pickup: null,
    payment: null,
    consultationRequestedAt: null,
  };
  /** The timeline of T-05-05: every status up to `upTo`, a day apart from `from`. */
  const tl = (from: string, ...statuses: string[]) =>
    statuses.map((status, i) => ({ status, reachedAt: new Date(Date.parse(from) + i * 86_400_000).toISOString() }));
  const pickup = { address: '12 Abovyan Street, Yerevan 0001, Armenia', note: 'Open daily 10:00–20:00. Ask for your gift at the reception.' };
  return [
    { ...base, id: '00000000-0000-4000-8000-00000000b001', status: 'registered', occasion: 'anniversary', occasionDate: daysFromToday(80), recipientRelation: 'partner', recipientAge: 34, likes: 'Jazz and old cameras', tier: 'signature', createdAt: '2026-11-20T10:00:00.000Z', timeline: tl('2026-11-20T10:00:00.000Z', 'registered') },
    { ...base, id: '00000000-0000-4000-8000-00000000b002', status: 'in_progress', occasion: 'birthday', occasionDate: daysFromToday(40), recipientRelation: 'parent', recipientAge: 58, recipientGender: 'female', likes: 'Gardening', tier: 'classic', hasUnreadMessage: true, createdAt: '2026-11-15T10:00:00.000Z', timeline: tl('2026-11-15T10:00:00.000Z', 'registered', 'in_progress') },
    { ...base, id: '00000000-0000-4000-8000-00000000b003', status: 'ready_for_pickup', occasion: 'other', occasionOther: 'Promotion', occasionDate: daysFromToday(10), recipientRelation: 'colleague', recipientAge: 41, likes: 'Coffee', tier: 'prestige', createdAt: '2026-11-01T10:00:00.000Z', timeline: tl('2026-11-01T10:00:00.000Z', 'registered', 'in_progress', 'approved', 'preparing', 'ready_for_pickup'), pickup, payment: { amountUsd: 4200, paidAt: '2026-11-03T10:00:00.000Z', refund: null } },
    { ...base, id: '00000000-0000-4000-8000-00000000b004', status: 'completed', occasion: 'wedding', occasionDate: '2026-10-12', recipientRelation: 'friend', recipientAge: 30, likes: 'Travel', tier: 'signature', createdAt: '2026-09-20T10:00:00.000Z', timeline: tl('2026-09-20T10:00:00.000Z', 'registered', 'in_progress', 'approved', 'preparing', 'ready_for_pickup', 'completed'), pickup: { ...pickup, note: null }, payment: { amountUsd: 1800, paidAt: '2026-09-22T10:00:00.000Z', refund: null } },
    { ...base, id: '00000000-0000-4000-8000-00000000b005', status: 'canceled', occasion: 'graduation', occasionDate: '2026-12-20', recipientRelation: 'child', recipientAge: 22, likes: 'Books', tier: 'classic', createdAt: '2026-11-10T10:00:00.000Z', timeline: tl('2026-11-10T10:00:00.000Z', 'registered', 'in_progress', 'approved', 'canceled'), payment: { amountUsd: 650, paidAt: '2026-11-12T10:00:00.000Z', refund: { status: 'succeeded', refundedAt: '2026-11-13T10:00:00.000Z' } } },
  ];
}

const state = {
  users: seedUsers(),
  giftRequests: seedGiftRequests(),
  /** giftRequestId → its gift options (T-03-05), in the order they were created. */
  giftOptions: seedGiftOptions(),
  /** giftOptionId → its comments, the oldest first (T-03-06). */
  comments: seedComments(),
  /** The requests for alternatives (T-03-06); the customer cannot read them back. */
  alternatives: [] as Record<string, unknown>[],
  /** giftRequestId → its chat messages, the oldest first (T-07-03). */
  chats: seedChats(),
  /** giftRequestId → the customer's review (T-06-03); the Completed seed request has none. */
  reviews: new Map<string, Record<string, unknown>>(),
  /** refreshToken → e-mail; removed at logout. */
  refreshTokens: new Map<string, string>(),
  /** Accounts whose password-reset code is still good (no expiry or tries in the mock). */
  resetCodes: new Set<string>(),
};

/** Back to the seed — for tests. */
export function resetMockServer() {
  state.users = seedUsers();
  state.giftRequests = seedGiftRequests();
  state.giftOptions = seedGiftOptions();
  state.comments = seedComments();
  state.alternatives = [];
  state.reviews.clear();
  state.chats = seedChats();
  state.refreshTokens.clear();
  state.resetCodes.clear();
}

// ---- answers -------------------------------------------------------------------------------

function error(status: number, code: string, path: string, details?: unknown): MockResponse {
  return {
    status,
    body: {
      statusCode: status,
      code,
      message: code,
      ...(details ? { details } : {}),
      requestId: 'mock',
      path,
      timestamp: new Date().toISOString(),
    },
  };
}

const ok = (body?: unknown, status = 200): MockResponse => ({ status, body });

/**
 * The access token names the account, so it stays valid across reloads of the app:
 * a login stored on the phone keeps working against a freshly started mock.
 */
const accessTokenFor = (email: string) => `mock-access.${email}`;

function loginAnswer(user: User) {
  const refreshToken = `mock-refresh.${user.email}.${uuid()}`;
  state.refreshTokens.set(refreshToken, user.email);
  return {
    accessToken: accessTokenFor(user.email),
    accessTokenExpiresIn: 900,
    refreshToken,
    user: { id: user.id, fullName: user.fullName, email: user.email },
  };
}

/** The account of a refresh token, also one issued before the app reloaded (the mock forgets). */
function userOfRefreshToken(token: unknown): User | undefined {
  if (typeof token !== 'string' || !token.startsWith('mock-refresh.')) return undefined;
  const email = state.refreshTokens.get(token) ?? token.split('.').slice(1, -1).join('.');
  return state.users.get(email);
}

function authUser(authorization: string | undefined): User | undefined {
  const token = authorization?.replace(/^Bearer /, '');
  if (!token?.startsWith('mock-access.')) return undefined;
  return state.users.get(token.slice('mock-access.'.length));
}

const isEmail = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isCode = (v: unknown): v is string => typeof v === 'string' && /^\d{6}$/.test(v);
const isPassword = (v: unknown, min = 8): v is string =>
  typeof v === 'string' && v.length >= min && v.length <= 128;
const nameOk = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length >= 1 && v.trim().length <= 255;

function listItem(g: GiftRequest) {
  return {
    id: g.id,
    status: g.status,
    group: PENDING.includes(g.status) ? 'pending' : 'history',
    occasion: g.occasion,
    occasionOther: g.occasionOther ?? null,
    recipientRelation: g.recipientRelation,
    recipientRelationOther: g.recipientRelationOther ?? null,
    occasionDate: g.occasionDate,
    hasUnreadMessage: g.hasUnreadMessage ?? false,
    createdAt: g.createdAt,
  };
}

function details(g: GiftRequest) {
  const { customerId: _c, formId: _f, payments: _p, ...rest } = g;
  return rest;
}

const OCCASIONS = ['birthday', 'anniversary', 'wedding', 'new_baby', 'graduation', 'holiday', 'thank_you', 'corporate', 'other'];
const RELATIONS = ['partner', 'parent', 'child', 'sibling', 'friend', 'colleague', 'client', 'other'];
const TIERS = ['classic', 'signature', 'prestige'];

/** The checks of T-02-07 that the mock repeats; details lists each field with its errors. */
function validateGiftRequest(b: Record<string, unknown>): Record<string, string[]> {
  const e: Record<string, string[]> = {};
  const add = (f: string, m: string) => (e[f] ??= []).push(m);
  const trimmed = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  if (!OCCASIONS.includes(b.occasion as string)) add('occasion', 'must be one of the occasions');
  if (b.occasion === 'other') {
    const t = trimmed(b.occasionOther);
    if (t.length < 1 || t.length > 100) add('occasionOther', 'must be 1 to 100 characters');
  } else if (b.occasionOther != null) add('occasionOther', 'only with other');
  if (typeof b.occasionDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.occasionDate))
    add('occasionDate', 'must be YYYY-MM-DD');
  else if (b.occasionDate < daysFromToday(0)) add('occasionDate', 'must be today or later');
  if (typeof b.timeZone !== 'string' || !b.timeZone) add('timeZone', 'required');
  if (!RELATIONS.includes(b.recipientRelation as string)) add('recipientRelation', 'must be one of the relations');
  if (b.recipientRelation === 'other') {
    const t = trimmed(b.recipientRelationOther);
    if (t.length < 1 || t.length > 100) add('recipientRelationOther', 'must be 1 to 100 characters');
  } else if (b.recipientRelationOther != null) add('recipientRelationOther', 'only with other');
  if (!Number.isInteger(b.recipientAge) || (b.recipientAge as number) < 0 || (b.recipientAge as number) > 120)
    add('recipientAge', 'must be a whole number from 0 to 120');
  if (![undefined, null, '', 'female', 'male'].includes(b.recipientGender as string))
    add('recipientGender', 'must be female, male or empty');
  const likes = trimmed(b.likes);
  if (likes.length < 1 || likes.length > 500) add('likes', 'must be 1 to 500 characters');
  for (const f of ['hobbies', 'avoid', 'inspirationText'])
    if (b[f] != null && (typeof b[f] !== 'string' || (b[f] as string).length > 500)) add(f, 'up to 500 characters');
  const links = b.inspirationLinks ?? [];
  if (!Array.isArray(links) || links.length > 3 || links.some((l) => typeof l !== 'string' || !/^https?:\/\//.test(l)))
    add('inspirationLinks', 'up to 3 web addresses');
  if (!TIERS.includes(b.tier as string)) add('tier', 'must be classic, signature or prestige');
  if (typeof b.formId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.formId))
    add('formId', 'must be a UUID');
  return e;
}

/**
 * The seed chats (T-07-03): the Registered Signature request has a conversation over two days with
 * a shared gift option, the Completed one a closed chat, the others none. The In Progress request
 * has an unread message from the concierge, so the dot shows on its way in.
 */
function seedChats(): Map<string, Record<string, unknown>[]> {
  const msg = (from: string, sentAt: string, extra: Record<string, unknown>) => ({
    id: uuid(), kind: 'text', from, text: null, photo: null, giftOption: null, sentAt, ...extra,
  });
  return new Map([
    ['00000000-0000-4000-8000-00000000b001', [
      msg('concierge', '2026-11-23T10:02:00.000Z', { text: 'Hello Anna, I am preparing the gift options for your partner. Do they prefer warm or cool colours?' }),
      msg('customer', '2026-11-23T10:15:00.000Z', { text: 'Warm colours, they love jazz and old cameras.' }),
      msg('concierge', '2026-11-24T09:30:00.000Z', { kind: 'gift_option', giftOption: null }),
      msg('concierge', '2026-11-24T09:31:00.000Z', { text: 'The option I shared was replaced with a better one.' }),
    ]],
    ['00000000-0000-4000-8000-00000000b002', [
      msg('concierge', '2026-11-26T12:00:00.000Z', { text: 'Your gift options are ready on the request details.' }),
    ]],
    ['00000000-0000-4000-8000-00000000b004', [
      msg('concierge', '2026-10-13T12:15:00.000Z', { text: 'Thank you for collecting your gift. We hope they love it.' }),
      msg('customer', '2026-10-13T12:40:00.000Z', { text: 'They did, thank you for everything!' }),
    ]],
  ]);
}

// ---- routes --------------------------------------------------------------------------------

export function handleMockRequest(
  method: string,
  path: string,
  body: Record<string, unknown> | undefined,
  headers: Record<string, string>,
  /** How many photo files a multipart call carried (the mock keeps only their number). */
  photoCount = 0,
): MockResponse {
  const b = body ?? {};

  // T-00-06 — registration and the e-mail code
  if (method === 'POST' && path === '/api/v1/auth/register') {
    const invalid: Record<string, string[]> = {};
    if (!nameOk(b.fullName)) invalid.fullName = ['required'];
    if (!isEmail(b.email)) invalid.email = ['must be a valid e-mail'];
    if (!isPassword(b.password)) invalid.password = ['must be 8 to 128 characters'];
    if (Object.keys(invalid).length) return error(400, 'VALIDATION_FAILED', path, invalid);
    const email = (b.email as string).toLowerCase();
    if (state.users.has(email)) return error(409, 'EMAIL_ALREADY_REGISTERED', path);
    state.users.set(email, { id: uuid(), fullName: (b.fullName as string).trim(), email, password: b.password as string, verified: false });
    return ok({ email }, 201);
  }
  if (method === 'POST' && path === '/api/v1/auth/verification-code/resend') {
    if (!isEmail(b.email)) return error(400, 'VALIDATION_FAILED', path, { email: ['must be a valid e-mail'] });
    const user = state.users.get(b.email.toLowerCase());
    if (!user) return error(404, 'ACCOUNT_NOT_FOUND', path);
    if (user.verified) return error(409, 'ACCOUNT_ALREADY_VERIFIED', path);
    return ok({ email: user.email });
  }
  if (method === 'POST' && path === '/api/v1/auth/verify-email') {
    if (!isEmail(b.email) || !isCode(b.code)) return error(400, 'VALIDATION_FAILED', path);
    const user = state.users.get(b.email.toLowerCase());
    if (!user) return error(404, 'ACCOUNT_NOT_FOUND', path);
    if (user.verified) return error(409, 'ACCOUNT_ALREADY_VERIFIED', path);
    if (b.code !== MOCK_CODE) return error(400, 'CODE_WRONG', path);
    user.verified = true;
    return ok(loginAnswer(user));
  }

  // T-00-07 — login, refresh, logout
  if (method === 'POST' && path === '/api/v1/auth/login') {
    if (!isEmail(b.email) || !isPassword(b.password, 1)) return error(400, 'VALIDATION_FAILED', path);
    const user = state.users.get(b.email.toLowerCase());
    if (!user || user.password !== b.password) return error(401, 'INVALID_CREDENTIALS', path);
    if (!user.verified) return error(403, 'EMAIL_NOT_VERIFIED', path);
    return ok(loginAnswer(user));
  }
  if (method === 'POST' && path === '/api/v1/auth/refresh') {
    const user = userOfRefreshToken(b.refreshToken);
    if (!user) return error(401, 'SESSION_INVALID', path);
    return ok({ accessToken: accessTokenFor(user.email), accessTokenExpiresIn: 900 });
  }
  if (method === 'POST' && path === '/api/v1/auth/logout') {
    if (typeof b.refreshToken === 'string') state.refreshTokens.delete(b.refreshToken);
    return { status: 204 };
  }

  // T-00-08 — "Forgot password"
  if (method === 'POST' && path === '/api/v1/auth/password-reset/code') {
    if (!isEmail(b.email)) return error(400, 'VALIDATION_FAILED', path, { email: ['must be a valid e-mail'] });
    const user = state.users.get(b.email.toLowerCase());
    if (!user) return error(404, 'ACCOUNT_NOT_FOUND', path);
    state.resetCodes.add(user.email);
    return ok({ email: user.email });
  }
  if (method === 'POST' && (path === '/api/v1/auth/password-reset/check-code' || path === '/api/v1/auth/password-reset/new-password')) {
    const setting = path.endsWith('new-password');
    if (!isEmail(b.email) || !isCode(b.code) || (setting && !isPassword(b.newPassword)))
      return error(400, 'VALIDATION_FAILED', path);
    const user = state.users.get(b.email.toLowerCase());
    if (!user) return error(404, 'ACCOUNT_NOT_FOUND', path);
    if (!state.resetCodes.has(user.email)) return error(400, 'CODE_NO_LONGER_VALID', path);
    if (b.code !== MOCK_CODE) return error(400, 'CODE_WRONG', path);
    if (setting) {
      // As the T-00-08 Result says: the password changes, every login ends, the account stays as it was.
      user.password = b.newPassword as string;
      state.resetCodes.delete(user.email);
      for (const [t, e] of state.refreshTokens) if (e === user.email) state.refreshTokens.delete(t);
    }
    return { status: 204 };
  }

  // Everything below needs a customer's access token.
  const user = authUser(headers.Authorization);
  const protectedPath =
    path.startsWith('/api/v1/users/') ||
    path.startsWith('/api/v1/gift-requests') ||
    path.startsWith('/api/v1/reviews/');
  if (protectedPath && !user) return error(401, 'UNAUTHORIZED', path);

  // T-01-06 — profile
  if (user && path === '/api/v1/users/me') {
    if (method === 'GET') return ok({ fullName: user.fullName, email: user.email });
    if (method === 'PATCH') {
      if (!nameOk(b.fullName) || Object.keys(b).some((k) => k !== 'fullName'))
        return error(400, 'VALIDATION_FAILED', path, { fullName: ['required'] });
      user.fullName = b.fullName.trim();
      return ok({ fullName: user.fullName, email: user.email });
    }
  }
  if (user && method === 'POST' && path === '/api/v1/users/me/password') {
    if (!isPassword(b.currentPassword, 1) || !isPassword(b.newPassword)) return error(400, 'VALIDATION_FAILED', path);
    if (b.currentPassword !== user.password) return error(400, 'CURRENT_PASSWORD_WRONG', path);
    user.password = b.newPassword;
    return { status: 204 };
  }

  // T-06-04 — the reviews for the home screen. The mock has no approved review, so part 4 stays hidden.
  if (user && method === 'GET' && path === '/api/v1/reviews/home') return ok({ items: [] });

  // T-02-07, T-02-08 — gift requests
  if (user && path === '/api/v1/gift-requests') {
    const mine = state.giftRequests.filter((g) => g.customerId === user.id);
    if (method === 'GET') {
      const items = [...mine].sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map(listItem);
      return ok({ items });
    }
    if (method === 'POST') {
      const invalid = validateGiftRequest(b);
      if (Object.keys(invalid).length) return error(400, 'VALIDATION_FAILED', path, invalid);
      if (photoCount > 3) return error(400, 'TOO_MANY_PHOTOS', path);
      // A form sent again gives back its first gift request (F-02 BR-27).
      const first = mine.find((g) => g.formId === b.formId);
      if (first) return ok(details(first), 201);
      const { timeZone: _tz, ...answers } = b;
      const created: GiftRequest = {
        occasionOther: null,
        recipientRelationOther: null,
        recipientGender: null,
        hobbies: null,
        avoid: null,
        inspirationText: null,
        inspirationLinks: [],
        ...answers,
        photos: Array.from({ length: photoCount }, () => ({ id: uuid(), contentType: 'image/jpeg', sizeBytes: 0 })),
        hasUnreadMessage: false,
        id: uuid(),
        customerId: user.id,
        status: 'registered',
        createdAt: new Date().toISOString(),
        pickup: null,
        payment: null,
        consultationRequestedAt: null,
      };
      created.timeline = [{ status: 'registered', reachedAt: created.createdAt }];
      for (const f of ['hobbies', 'avoid', 'inspirationText', 'recipientGender'])
        if (created[f] === '') created[f] = null;
      state.giftRequests.push(created);
      return ok(details(created), 201);
    }
  }
  // T-08-02 — the customer asks for a consultation, once per Signature or Prestige gift request
  // while Registered or In Progress; the line "Consultation requested" goes into the chat.
  const consultPath = user && method === 'POST' ? /^\/api\/v1\/gift-requests\/([^/]+)\/consultation$/.exec(path) : null;
  if (user && consultPath) {
    const g = state.giftRequests.find((x) => x.id === consultPath[1] && x.customerId === user.id);
    if (!g) return error(404, 'GIFT_REQUEST_NOT_FOUND', path);
    if (g.consultationRequestedAt) return error(409, 'CONSULTATION_ALREADY_REQUESTED', path);
    if (!['signature', 'prestige'].includes(g.tier as string)) return error(409, 'CONSULTATION_NOT_IN_TIER', path);
    if (!['registered', 'in_progress'].includes(g.status as string)) return error(409, 'CONSULTATION_NOT_IN_STATUS', path);
    const requestedAt = new Date().toISOString();
    g.consultationRequestedAt = requestedAt;
    const line = { id: uuid(), kind: 'consultation_requested', from: 'customer', text: null, photo: null, giftOption: null, sentAt: requestedAt };
    state.chats.set(g.id, [...(state.chats.get(g.id) ?? []), line]);
    return ok({ requestedAt, chatMessageId: line.id }, 201);
  }
  // T-05-06 — the customer cancels their gift request while Registered, In Progress or Approved.
  const cancelPath = user && method === 'POST' ? /^\/api\/v1\/gift-requests\/([^/]+)\/cancel$/.exec(path) : null;
  if (user && cancelPath) {
    const g = state.giftRequests.find((x) => x.id === cancelPath[1] && x.customerId === user.id);
    if (!g) return error(404, 'GIFT_REQUEST_NOT_FOUND', path);
    if (!['registered', 'in_progress', 'approved'].includes(g.status as string)) return error(409, 'CANCEL_NOT_ALLOWED', path);
    const canceledAt = new Date().toISOString();
    g.status = 'canceled';
    g.timeline = [...((g.timeline as unknown[]) ?? []), { status: 'canceled', reachedAt: canceledAt }];
    const paid = g.payment as Record<string, unknown> | null;
    if (paid) g.payment = { ...paid, refund: { status: 'succeeded', refundedAt: canceledAt } };
    return ok({ id: g.id, status: 'canceled', canceledAt, payment: g.payment ?? null });
  }

  // T-04-02 — paying for a gift option. The mock has no Stripe: on the In Progress seed request the
  // first gift option is paid, the second answers 409 GIFT_OPTION_CHANGED, the third 402
  // PAYMENT_FAILED, so every outcome of the checkout can be seen in development.
  const payPath = user ? /^\/api\/v1\/gift-requests\/([^/]+)\/payments(?:\/([^/]+))?$/.exec(path) : null;
  if (user && payPath) {
    const g = state.giftRequests.find((x) => x.id === payPath[1] && x.customerId === user.id);
    if (!g) return error(404, 'GIFT_REQUEST_NOT_FOUND', path);
    if (method === 'GET' && payPath[2]) {
      const p = (g.payments as Record<string, unknown>[] | undefined)?.find((x) => x.id === payPath[2]);
      return p ? ok(p) : error(404, 'PAYMENT_NOT_FOUND', path);
    }
    if (method === 'POST' && !payPath[2]) {
      if (typeof b.confirmationTokenId !== 'string' || typeof b.giftOptionId !== 'string' || typeof b.giftOptionVersion !== 'number')
        return error(400, 'VALIDATION_FAILED', path);
      if (g.status !== 'in_progress') return error(409, 'GIFT_REQUEST_NOT_IN_PROGRESS', path);
      const options = state.giftOptions.get(g.id) ?? [];
      const index = options.findIndex((o) => o.id === b.giftOptionId);
      const opt = options[index];
      if (!opt || opt.version !== b.giftOptionVersion || index === 1) return error(409, 'GIFT_OPTION_CHANGED', path);
      if (index === 2) return error(402, 'PAYMENT_FAILED', path);
      const paidAt = new Date().toISOString();
      const payment = { id: uuid(), status: 'succeeded', giftOptionId: opt.id, amountUsd: opt.priceUsd, paidAt };
      g.payments = [...((g.payments as unknown[]) ?? []), payment];
      g.status = 'approved';
      g.timeline = [...((g.timeline as unknown[]) ?? []), { status: 'approved', reachedAt: paidAt }];
      g.payment = { amountUsd: opt.priceUsd, paidAt, refund: null };
      opt.selected = true;
      return ok({ ...payment, clientSecret: null }, 201);
    }
  }

  // T-03-06 — comments on a gift option, and requests for alternatives.
  const commentsPath = user ? /^\/api\/v1\/gift-requests\/([^/]+)\/gift-options\/([^/]+)\/comments$/.exec(path) : null;
  if (user && commentsPath) {
    const g = state.giftRequests.find((x) => x.id === commentsPath[1] && x.customerId === user.id);
    if (!g) return error(404, 'GIFT_REQUEST_NOT_FOUND', path);
    const opt = (state.giftOptions.get(g.id) ?? []).find((o) => o.id === commentsPath[2]);
    if (!opt) return error(404, 'GIFT_OPTION_NOT_FOUND', path);
    const list = state.comments.get(commentsPath[2]) ?? [];
    if (method === 'GET') return ok({ items: list });
    if (method === 'POST') {
      if (g.status !== 'in_progress') return error(409, 'GIFT_REQUEST_NOT_IN_PROGRESS', path);
      const text = typeof b.text === 'string' ? b.text.trim() : '';
      if (text.length < 1 || text.length > 500) return error(400, 'VALIDATION_FAILED', path, [{ field: 'text', errors: ['1 to 500 characters'] }]);
      const c = { id: uuid(), text, createdAt: new Date().toISOString() };
      state.comments.set(commentsPath[2], [...list, c]);
      return ok(c, 201);
    }
  }
  const altPath = user && method === 'POST' ? /^\/api\/v1\/gift-requests\/([^/]+)\/alternatives-requests$/.exec(path) : null;
  if (user && altPath) {
    const g = state.giftRequests.find((x) => x.id === altPath[1] && x.customerId === user.id);
    if (!g) return error(404, 'GIFT_REQUEST_NOT_FOUND', path);
    if (g.status !== 'in_progress') return error(409, 'GIFT_REQUEST_NOT_IN_PROGRESS', path);
    if ((state.giftOptions.get(g.id) ?? []).length === 0) return error(409, 'GIFT_REQUEST_HAS_NO_GIFT_OPTIONS', path);
    const note = typeof b.note === 'string' && b.note.trim() ? b.note.trim() : null;
    if (note && note.length > 500) return error(400, 'VALIDATION_FAILED', path, [{ field: 'note', errors: ['up to 500 characters'] }]);
    const r = { id: uuid(), note, createdAt: new Date().toISOString() };
    state.alternatives.push({ ...r, giftRequestId: g.id });
    return ok(r, 201);
  }

  // T-07-03, T-07-04 — the chat of the customer's gift request; opening it marks it read. The
  // mock has no real time.
  const chatPath = user ? /^\/api\/v1\/gift-requests\/([^/]+)\/chat\/(messages|read)$/.exec(path) : null;
  if (user && chatPath) {
    const g = state.giftRequests.find((x) => x.id === chatPath[1] && x.customerId === user.id);
    if (!g) return error(404, 'GIFT_REQUEST_NOT_FOUND', path);
    const items = state.chats.get(g.id) ?? [];
    const canSend = !['completed', 'canceled'].includes(g.status as string);
    if (chatPath[2] === 'read' && method === 'POST') {
      g.hasUnreadMessage = false;
      return ok(undefined, 204);
    }
    if (method === 'GET') {
      g.hasUnreadMessage = false;
      return ok({ canSend, items });
    }
    if (method === 'POST') {
      if (!canSend) return error(409, 'CHAT_CLOSED', path);
      const text = typeof b.text === 'string' ? b.text.trim() : '';
      if (photoCount === 0 && !text) return error(400, 'VALIDATION_FAILED', path, [{ field: 'message', errors: ['a text or one photo'] }]);
      if (text.length > 1000) return error(400, 'VALIDATION_FAILED', path, [{ field: 'text', errors: ['up to 1,000 characters'] }]);
      const message = {
        id: uuid(),
        kind: photoCount ? 'photo' : 'text',
        from: 'customer',
        text: photoCount ? null : text,
        photo: photoCount ? { contentType: 'image/jpeg', sizeBytes: 0, url: `${path}/x/photo` } : null,
        giftOption: null,
        sentAt: new Date().toISOString(),
      };
      state.chats.set(g.id, [...items, message]);
      return ok(message, 201);
    }
  }

  // T-06-03 — the customer's review of a Completed gift request: one, final, starts as waiting.
  const reviewPath = user ? /^\/api\/v1\/gift-requests\/([^/]+)\/review$/.exec(path) : null;
  if (user && reviewPath && (method === 'GET' || method === 'POST')) {
    const g = state.giftRequests.find((x) => x.id === reviewPath[1] && x.customerId === user.id);
    if (!g) return error(404, 'GIFT_REQUEST_NOT_FOUND', path);
    if (method === 'GET') return ok({ review: state.reviews.get(g.id) ?? null });
    if (g.status !== 'completed') return error(409, 'GIFT_REQUEST_NOT_COMPLETED', path);
    if (state.reviews.has(g.id)) return error(409, 'REVIEW_ALREADY_EXISTS', path);
    const stars = b.stars;
    if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5)
      return error(400, 'VALIDATION_FAILED', path, [{ field: 'stars', errors: ['a whole number from 1 to 5'] }]);
    const text = typeof b.text === 'string' && b.text.trim() ? b.text.trim() : null;
    if (text && text.length > 500) return error(400, 'VALIDATION_FAILED', path, [{ field: 'text', errors: ['up to 500 characters'] }]);
    const review = { id: uuid(), stars, text, state: 'waiting', createdAt: new Date().toISOString() };
    state.reviews.set(g.id, review);
    return ok(review, 201);
  }

  // T-03-05 — the gift options of the customer's own gift request.
  const options = user && method === 'GET' ? /^\/api\/v1\/gift-requests\/([^/]+)\/gift-options$/.exec(path) : null;
  if (user && options) {
    const g = state.giftRequests.find((x) => x.id === options[1] && x.customerId === user.id);
    return g ? ok({ items: state.giftOptions.get(g.id) ?? [] }) : error(404, 'GIFT_REQUEST_NOT_FOUND', path);
  }
  const one = user && method === 'GET' ? /^\/api\/v1\/gift-requests\/([^/]+)$/.exec(path) : null;
  if (user && one) {
    const g = state.giftRequests.find((x) => x.id === one[1] && x.customerId === user.id);
    return g ? ok(details(g)) : error(404, 'GIFT_REQUEST_NOT_FOUND', path);
  }

  return error(404, 'NOT_FOUND', path, { mock: `No mock for ${method} ${path}` });
}
