import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import RequestDetailsScreen, { detailsData } from '@/app/request/[id]';
import { ApiError } from '@/lib/api/client';
import {
  askForAlternatives,
  askForConsultation,
  cancelGiftRequest,
  getGiftRequest,
  getReview,
  listComments,
  listGiftOptions,
  sendReview,
  writeComment,
  type GiftOption,
  type GiftRequestDetails,
} from '@/lib/api/gift-requests';

jest.mock('expo-router', () => {
  // jest.mock factories cannot use imports.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return {
    router: { navigate: jest.fn(), push: jest.fn() },
    useLocalSearchParams: () => ({ id: 'req-1' }),
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});

jest.mock('@/lib/api/gift-requests', () => ({
  cancelGiftRequest: jest.fn(),
  getGiftRequest: jest.fn(),
  listGiftOptions: jest.fn(),
  listComments: jest.fn(),
  writeComment: jest.fn(),
  askForAlternatives: jest.fn(),
  askForConsultation: jest.fn(),
  getReview: jest.fn(),
  sendReview: jest.fn(),
}));
const mockGet = getGiftRequest as jest.MockedFunction<typeof getGiftRequest>;
const mockOptions = listGiftOptions as jest.MockedFunction<typeof listGiftOptions>;
const mockComments = listComments as jest.MockedFunction<typeof listComments>;
const mockWrite = writeComment as jest.MockedFunction<typeof writeComment>;
const mockAsk = askForAlternatives as jest.MockedFunction<typeof askForAlternatives>;
const mockCancel = cancelGiftRequest as jest.MockedFunction<typeof cancelGiftRequest>;
const mockConsult = askForConsultation as jest.MockedFunction<typeof askForConsultation>;
const mockGetReview = getReview as jest.MockedFunction<typeof getReview>;
const mockSendReview = sendReview as jest.MockedFunction<typeof sendReview>;

const base: GiftRequestDetails = {
  id: 'req-1',
  status: 'registered',
  occasion: 'birthday',
  occasionOther: null,
  occasionDate: '2027-01-03',
  recipientRelation: 'parent',
  recipientRelationOther: null,
  recipientAge: 58,
  recipientGender: null,
  likes: 'Gardening',
  hobbies: null,
  avoid: null,
  inspirationText: null,
  inspirationLinks: [],
  photos: [],
  tier: 'signature',
  createdAt: '2026-11-27T10:00:00.000Z',
  timeline: [{ status: 'registered', reachedAt: '2026-11-20T10:24:00.000Z' }],
  pickup: null,
  payment: null,
  consultationRequestedAt: null,
  hasUnreadMessage: false,
};

describe('T-02-14 the request details', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOptions.mockResolvedValue([]);
    mockComments.mockResolvedValue([]);
  });

  it('shows the header "occasion · who", "Your request" and "Gifting tier"; nothing to edit', async () => {
    mockGet.mockResolvedValue(base);
    await render(<RequestDetailsScreen />);
    expect(await screen.findByText('Birthday · Parent')).toBeTruthy();
    expect(mockGet).toHaveBeenCalledWith('req-1');
    expect(screen.getByText('Your request')).toBeTruthy();
    expect(screen.getByText('Birthday')).toBeTruthy();
    expect(screen.getByText('3 January 2027')).toBeTruthy();
    expect(screen.getByText('Parent')).toBeTruthy();
    expect(screen.getByText('58')).toBeTruthy();
    expect(screen.getByText('Gardening')).toBeTruthy();
    expect(screen.getByText('Gifting tier')).toBeTruthy();
    expect(screen.getByText('Signature')).toBeTruthy();
    expect(screen.getByText('$1,000 to $3,000')).toBeTruthy();
    // Optional answers left empty, and the whole inspiration group, are left out.
    for (const label of ['Gender', 'Hobbies', 'What to avoid', 'Inspiration', 'Photos', 'Links'])
      expect(screen.queryByText(label)).toBeNull();
    // A sent gift request cannot be edited.
    expect(screen.queryByText('Edit')).toBeNull();
  });

  it('shows every answer that was given, Other texts as typed, photos in order and links without https://', () => {
    const data = detailsData({
      ...base,
      occasion: 'other',
      occasionOther: 'Promotion',
      recipientRelation: 'other',
      recipientRelationOther: 'Mentor',
      recipientGender: 'male',
      hobbies: 'Chess',
      avoid: 'Strong scents',
      inspirationText: 'Like last year',
      inspirationLinks: ['https://example.com/a'],
      photos: [
        { id: 'p1', contentType: 'image/jpeg', sizeBytes: 1, url: '/api/v1/gift-requests/req-1/photos/p1' },
        { id: 'p2', contentType: 'image/jpeg', sizeBytes: 1, url: '/api/v1/gift-requests/req-1/photos/p2' },
      ],
    });
    expect(data).toMatchObject({
      occasion: 'Promotion',
      relation: 'Mentor',
      gender: 'Male',
      hobbies: 'Chess',
      avoid: 'Strong scents',
      inspirationText: 'Like last year',
      links: ['https://example.com/a'],
    });
    expect(data.photos.map((p) => p.key)).toEqual(['p1', 'p2']);
  });

  it('the back arrow opens "My Gift Requests"', async () => {
    mockGet.mockResolvedValue(base);
    await render(<RequestDetailsScreen />);
    await screen.findByText('Birthday · Parent');
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(router.navigate).toHaveBeenCalledWith('/gift-requests');
  });

  it("another customer's or an unknown gift request → the standard error, the arrow still there", async () => {
    mockGet.mockRejectedValue(new ApiError(404, 'GIFT_REQUEST_NOT_FOUND'));
    await render(<RequestDetailsScreen />);
    expect(await screen.findByText('Something went wrong — try again')).toBeTruthy();
    expect(screen.getByLabelText('Back')).toBeTruthy();
    expect(screen.queryByText('Your request')).toBeNull();
  });

  describe('T-05-07 the status, the timeline and the pickup address', () => {
    it('just sent: the pill Registered, Registered current with its date, five stages ahead, no pickup', async () => {
      mockGet.mockResolvedValue(base);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByTestId('status pill')).toBeTruthy();
      expect(screen.getByTestId('stage Registered').props.accessibilityLabel).toMatch(/^Registered, \d+ November 2026, \d\d:\d\d, current$/);
      for (const s of ['In Progress', 'Approved', 'Preparing', 'Ready for Pickup', 'Completed'])
        expect(screen.getByTestId(`stage ${s}`).props.accessibilityLabel).toBe(`${s}, not reached yet`);
      expect(screen.queryByText('Pickup address')).toBeNull();
      expect(screen.queryByText('Your payment is refunded in full.')).toBeNull();
    });

    it('Ready for Pickup with a note: the pickup address with its note; no button to confirm the pickup', async () => {
      mockGet.mockResolvedValue({
        ...base,
        status: 'ready_for_pickup',
        timeline: [
          { status: 'registered', reachedAt: '2026-11-20T10:24:00.000Z' },
          { status: 'in_progress', reachedAt: '2026-11-21T09:15:00.000Z' },
          { status: 'approved', reachedAt: '2026-11-23T16:40:00.000Z' },
          { status: 'preparing', reachedAt: '2026-11-24T11:02:00.000Z' },
          { status: 'ready_for_pickup', reachedAt: '2026-12-02T15:30:00.000Z' },
        ],
        pickup: { address: '12 Abovyan Street, Yerevan 0001, Armenia', note: 'Open daily 10:00–20:00.' },
      });
      await render(<RequestDetailsScreen />);
      expect(await screen.findByText('Pickup address')).toBeTruthy();
      expect(screen.getByText('12 Abovyan Street, Yerevan 0001, Armenia')).toBeTruthy();
      expect(screen.getByText('Open daily 10:00–20:00.')).toBeTruthy();
      expect(screen.getByTestId('stage Ready for Pickup').props.accessibilityLabel).toMatch(/, current$/);
      expect(screen.queryByRole('button', { name: /pick/i })).toBeNull();
    });

    const canceled: GiftRequestDetails = {
      ...base,
      status: 'canceled',
      timeline: [
        { status: 'registered', reachedAt: '2026-11-20T10:24:00.000Z' },
        { status: 'in_progress', reachedAt: '2026-11-21T09:15:00.000Z' },
        { status: 'canceled', reachedAt: '2026-11-23T19:30:00.000Z' },
      ],
      payment: { amountUsd: 1250, paidAt: '2026-11-22T10:00:00.000Z', refund: { status: 'succeeded' } },
    };

    it('Canceled and paid: the refund line, the stages reached, then Canceled', async () => {
      mockGet.mockResolvedValue(canceled);
      await render(<RequestDetailsScreen />);
      expect(await screen.findByText('Your payment is refunded in full.')).toBeTruthy();
      expect(screen.getByTestId('stage Canceled')).toBeTruthy();
      expect(screen.queryByTestId('stage Approved')).toBeNull();
      expect(screen.queryByTestId('stage Completed')).toBeNull();
    });

    it('Canceled and not paid: no refund line', async () => {
      mockGet.mockResolvedValue({ ...canceled, payment: null });
      await render(<RequestDetailsScreen />);
      await screen.findByTestId('stage Canceled');
      expect(screen.queryByText('Your payment is refunded in full.')).toBeNull();
    });
  });

  describe('T-03-09 the gift options', () => {
    const option = (id: string, title: string, selected = false): GiftOption => ({
      id,
      title,
      description: 'A silk scarf hand-painted with peonies.',
      priceUsd: 1250,
      image: { id: `${id}-img`, contentType: 'image/jpeg', sizeBytes: 1, url: `/img/${id}` },
      selected,
      createdAt: '2026-11-16T10:00:00Z',
      updatedAt: '2026-11-16T10:00:00Z',
      version: 1,
    });

    it('none yet → the empty box with its text', async () => {
      mockGet.mockResolvedValue(base);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Gift options')).toBeTruthy();
      expect(
        screen.getByText('Your concierge is preparing up to three gift options. They will appear here.'),
      ).toBeTruthy();
      expect(screen.queryByText('Select this option')).toBeNull();
    });

    it('In Progress → each card with the title, the price "$1,250" and "Select this option"', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'in_progress' });
      mockOptions.mockResolvedValue([option('a', 'Silk scarf'), option('b', 'Tea set')]);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Silk scarf')).toBeTruthy();
      expect(screen.getByText('Tea set')).toBeTruthy();
      expect(screen.getAllByText('$1,250')).toHaveLength(2);
      expect(screen.getAllByText('Select this option')).toHaveLength(2);
      expect(screen.queryByTestId('selected pill')).toBeNull();
      // A tap opens the checkout for that gift option (T-04-04) and marks nothing as selected.
      await fireEvent.press(screen.getByTestId('select Silk scarf'));
      expect(router.push).toHaveBeenCalledWith({ pathname: '/checkout', params: { id: 'req-1', optionId: 'a' } });
      expect(screen.queryByTestId('selected pill')).toBeNull();
    });

    it('from Approved on → no "Select this option"; the paid one has "Selected"; the others stay', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'approved' });
      mockOptions.mockResolvedValue([option('a', 'Silk scarf', true), option('b', 'Tea set')]);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Selected')).toBeTruthy();
      expect(screen.getByText('Tea set')).toBeTruthy();
      expect(screen.queryByText('Select this option')).toBeNull();
    });

    it('Canceled with no gift option → no section', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'canceled', timeline: [] });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Your request')).toBeTruthy();
      expect(screen.queryByText('Gift options')).toBeNull();
    });
  });

  describe('T-03-10 comments and "Ask for alternatives"', () => {
    const option = (id: string, title: string): GiftOption => ({
      id,
      title,
      description: 'A gift.',
      priceUsd: 1250,
      image: { id: `${id}-img`, contentType: 'image/jpeg', sizeBytes: 1, url: `/img/${id}` },
      selected: false,
      createdAt: '2026-11-16T10:00:00Z',
      updatedAt: '2026-11-16T10:00:00Z',
      version: 1,
    });
    const inProgress = { ...base, status: 'in_progress' as const };

    beforeEach(() => {
      mockOptions.mockResolvedValue([option('a', 'Silk scarf'), option('b', 'Tea set')]);
      mockComments.mockImplementation(async (_g, optionId) =>
        optionId === 'a'
          ? [
              { id: 'c1', text: 'Could the scarf be in blue?', createdAt: '2026-11-22T14:40:00Z' },
              { id: 'c2', text: 'A smaller box would be better.', createdAt: '2026-11-23T05:12:00Z' },
            ]
          : [],
      );
    });

    it('shows "Comments" with each comment and its date, oldest first; none → no "Comments" part', async () => {
      mockGet.mockResolvedValue(inProgress);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getAllByText('Comments')).toHaveLength(1);
      const first = screen.getByText('Could the scarf be in blue?');
      const second = screen.getByText('A smaller box would be better.');
      expect(first).toBeTruthy();
      expect(second).toBeTruthy();
      expect(within(screen.getByTestId('comments')).getAllByText(/^\d{1,2} November 2026, \d{2}:\d{2}$/)).toHaveLength(2);
      // No edit, delete or reply.
      expect(screen.queryByText(/Edit|Delete|Reply/)).toBeNull();
    });

    it('In Progress: "Write a comment" on each card; typing shows the counter; stops at 500', async () => {
      mockGet.mockResolvedValue(inProgress);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      const field = screen.getByTestId('comment input Silk scarf');
      expect(screen.getByTestId('comment input Tea set')).toBeTruthy();
      expect(field.props.placeholder).toBe('Write a comment');
      expect(field.props.maxLength).toBe(500);
      await fireEvent.changeText(field, 'Could the price stay under $1,300?');
      expect(screen.getByText('34/500')).toBeTruthy();
    });

    it('sends a comment: it shows under the older ones and the field empties; an empty one is not sent', async () => {
      mockGet.mockResolvedValue(inProgress);
      mockWrite.mockResolvedValue({ id: 'c3', text: 'Under $1,300?', createdAt: '2026-11-24T09:00:00Z' });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      await fireEvent.press(screen.getByTestId('send comment Silk scarf'));
      expect(mockWrite).not.toHaveBeenCalled();
      await fireEvent.changeText(screen.getByTestId('comment input Silk scarf'), '  Under $1,300?  ');
      await fireEvent.press(screen.getByTestId('send comment Silk scarf'));
      expect(mockWrite).toHaveBeenCalledWith('req-1', 'a', 'Under $1,300?');
      expect(await screen.findByText('Under $1,300?')).toBeTruthy();
      expect(screen.getByTestId('comment input Silk scarf').props.value).toBe('');
    });

    it('a refused comment → the standard error; the comment is not added', async () => {
      mockGet.mockResolvedValue(inProgress);
      mockWrite.mockRejectedValue(new ApiError(409, 'GIFT_REQUEST_NOT_IN_PROGRESS'));
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      await fireEvent.changeText(screen.getByTestId('comment input Silk scarf'), 'Hello');
      await fireEvent.press(screen.getByTestId('send comment Silk scarf'));
      expect(await screen.findByText('Something went wrong — try again')).toBeTruthy();
      expect(screen.queryByText('Hello')).toBeNull();
    });

    it('"Ask for alternatives": the sheet, "Send" with no note and with a note; the green line; the button stays', async () => {
      mockGet.mockResolvedValue(inProgress);
      mockAsk.mockResolvedValue({ id: 'r1', note: null, createdAt: '2026-11-24T09:00:00Z' });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      await fireEvent.press(screen.getByText('Ask for alternatives'));
      expect(screen.getAllByText('Ask for alternatives').length).toBe(2); // the button and the sheet title
      expect(screen.getByText('Note (optional)')).toBeTruthy();
      expect(screen.getByText('0/500')).toBeTruthy();
      await fireEvent.press(screen.getByText('Send'));
      expect(mockAsk).toHaveBeenCalledWith('req-1', null);
      expect(await screen.findByText('Request sent. Your concierge will update the options.')).toBeTruthy();
      expect(screen.queryByText('Note (optional)')).toBeNull();

      await fireEvent.press(screen.getByText('Ask for alternatives'));
      await fireEvent.changeText(screen.getByTestId('Note (optional) input'), 'Something handmade');
      await fireEvent.press(screen.getByText('Send'));
      expect(mockAsk).toHaveBeenLastCalledWith('req-1', 'Something handmade');
      expect(screen.getByText('Ask for alternatives')).toBeTruthy();
    });

    it('from Approved on: comments can be read; no "Write a comment" and no "Ask for alternatives"', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'approved' });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Could the scarf be in blue?')).toBeTruthy();
      expect(screen.queryByTestId('comment input Silk scarf')).toBeNull();
      expect(screen.queryByText('Ask for alternatives')).toBeNull();
    });

    it('no gift option → no "Ask for alternatives"', async () => {
      mockGet.mockResolvedValue(inProgress);
      mockOptions.mockResolvedValue([]);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.queryByText('Ask for alternatives')).toBeNull();
    });
  });

  describe('T-07-06 the way into the chat', () => {
    it('every gift request has the row; the dot only with an unread message; a tap opens its chat', async () => {
      mockGet.mockResolvedValue(base);
      const { unmount } = await render(<RequestDetailsScreen />);
      expect(await screen.findByText('Chat with the concierge')).toBeTruthy();
      expect(screen.queryByTestId('chat unread')).toBeNull();
      await fireEvent.press(screen.getByTestId('chat way in'));
      expect(router.push).toHaveBeenCalledWith({ pathname: '/chat/[id]', params: { id: 'req-1' } });
      await unmount();
      mockGet.mockResolvedValue({ ...base, hasUnreadMessage: true });
      await render(<RequestDetailsScreen />);
      expect(await screen.findByTestId('chat unread')).toBeTruthy();
    });
  });

  describe('T-06-06 the review', () => {
    const completed: GiftRequestDetails = {
      ...base,
      status: 'completed',
      tier: 'classic',
      timeline: [],
      pickup: { address: '12 Abovyan Street', note: null },
    };
    const sent = { id: 'rv-1', stars: 4, text: 'She loved the tea set.', createdAt: '2026-11-27T12:00:00Z' };

    it('a Completed gift request with no review → the form: stars, the text box "0/500", "Send review"', async () => {
      mockGet.mockResolvedValue(completed);
      mockGetReview.mockResolvedValue(null);
      await render(<RequestDetailsScreen />);
      expect(await screen.findByText('Your review')).toBeTruthy();
      for (const n of [1, 2, 3, 4, 5]) expect(screen.getByTestId(`star ${n}`)).toBeTruthy();
      expect(screen.getByText('What you thought (optional)')).toBeTruthy();
      expect(screen.getByText('0/500')).toBeTruthy();
      expect(screen.getByText('Send review')).toBeTruthy();
      expect(screen.getByTestId('What you thought (optional) input').props.maxLength).toBe(500);
    });

    it('not Completed → no review section, and the review is not read', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'ready_for_pickup', pickup: { address: 'A', note: null } });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.queryByText('Your review')).toBeNull();
      expect(mockGetReview).not.toHaveBeenCalled();
    });

    it('"Send review" with no star → "Choose a rating.", nothing sent; a star takes it away', async () => {
      mockGet.mockResolvedValue(completed);
      mockGetReview.mockResolvedValue(null);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Your review');
      await fireEvent.press(screen.getByTestId('send review'));
      expect(screen.getByText('Choose a rating.')).toBeTruthy();
      expect(mockSendReview).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByTestId('star 3'));
      expect(screen.queryByText('Choose a rating.')).toBeNull();
      expect(screen.getByTestId('star 3').props.accessibilityState).toMatchObject({ checked: true });
    });

    it('stars only → sent with no text; then the review, read only, waiting for approval', async () => {
      mockGet.mockResolvedValue(completed);
      mockGetReview.mockResolvedValue(null);
      mockSendReview.mockResolvedValue({ ...sent, text: null, state: 'waiting' });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Your review');
      mockGetReview.mockResolvedValue({ ...sent, text: null, state: 'waiting' });
      await fireEvent.press(screen.getByTestId('star 4'));
      await fireEvent.press(screen.getByTestId('send review'));
      expect(mockSendReview).toHaveBeenCalledWith('req-1', 4, null);
      expect(await screen.findByText('Waiting for approval')).toBeTruthy();
      expect(screen.getByText('Other customers will see it once it is approved.')).toBeTruthy();
      expect(screen.getByLabelText('4 of 5 stars')).toBeTruthy();
      expect(screen.queryByText('Send review')).toBeNull();
    });

    it('stars and a text → both sent', async () => {
      mockGet.mockResolvedValue(completed);
      mockGetReview.mockResolvedValue(null);
      mockSendReview.mockResolvedValue({ ...sent, state: 'waiting' });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Your review');
      await fireEvent.press(screen.getByTestId('star 5'));
      await fireEvent.changeText(screen.getByTestId('What you thought (optional) input'), '  She loved the tea set. ');
      await fireEvent.press(screen.getByTestId('send review'));
      expect(mockSendReview).toHaveBeenCalledWith('req-1', 5, 'She loved the tea set.');
    });

    it('Approved and Rejected → their pill, the text, no form, no reason, nothing to change', async () => {
      for (const [state, label] of [
        ['approved', 'Approved'],
        ['rejected', 'Rejected'],
      ] as const) {
        mockGet.mockResolvedValue(completed);
        mockGetReview.mockResolvedValue({ ...sent, state });
        const { unmount } = await render(<RequestDetailsScreen />);
        expect(within(await screen.findByTestId('review state')).getByText(label)).toBeTruthy();
        expect(screen.getByText('She loved the tea set.')).toBeTruthy();
        expect(screen.queryByText('Other customers will see it once it is approved.')).toBeNull();
        expect(screen.queryByText('Send review')).toBeNull();
        expect(screen.queryByTestId('star 1')).toBeNull();
        await unmount();
      }
    });

    it('a refusal → "Something went wrong — try again"', async () => {
      mockGet.mockResolvedValue(completed);
      mockGetReview.mockResolvedValue(null);
      mockSendReview.mockRejectedValue(new ApiError(409, 'REVIEW_ALREADY_EXISTS'));
      await render(<RequestDetailsScreen />);
      await screen.findByText('Your review');
      await fireEvent.press(screen.getByTestId('star 2'));
      await fireEvent.press(screen.getByTestId('send review'));
      expect(await screen.findByText('Something went wrong — try again')).toBeTruthy();
    });
  });

  describe('T-08-03 asking for a consultation', () => {
    it('Signature and Prestige while Registered or In Progress → the button; Classic or Approved and later → none', async () => {
      for (const [tier, status] of [
        ['signature', 'registered'],
        ['signature', 'in_progress'],
        ['prestige', 'registered'],
        ['prestige', 'in_progress'],
      ] as const) {
        mockGet.mockResolvedValue({ ...base, tier, status });
        const { unmount } = await render(<RequestDetailsScreen />);
        await screen.findByText('Birthday · Parent');
        expect(screen.getByText('Ask for a consultation')).toBeTruthy();
        await unmount();
      }
      for (const [tier, status] of [
        ['classic', 'registered'],
        ['classic', 'in_progress'],
        ['signature', 'approved'],
        ['prestige', 'preparing'],
        ['signature', 'completed'],
        ['prestige', 'canceled'],
      ] as const) {
        mockGet.mockResolvedValue({ ...base, tier, status, timeline: [] });
        const { unmount } = await render(<RequestDetailsScreen />);
        await screen.findByText('Birthday · Parent');
        expect(screen.queryByText('Ask for a consultation')).toBeNull();
        expect(screen.queryByText('Consultation requested')).toBeNull();
        await unmount();
      }
    });

    it('pressing → sent at once with no question; then "Consultation requested" in its place', async () => {
      mockGet.mockResolvedValue(base);
      mockConsult.mockResolvedValue({ requestedAt: '2026-11-27T12:00:00Z', chatMessageId: 'm-1' });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      mockGet.mockResolvedValue({ ...base, consultationRequestedAt: '2026-11-27T12:00:00Z' });
      await fireEvent.press(screen.getByTestId('consultation button'));
      expect(mockConsult).toHaveBeenCalledWith('req-1');
      expect(await screen.findByText('Consultation requested')).toBeTruthy();
      expect(screen.getByText('Your concierge will arrange it in the chat.')).toBeTruthy();
      expect(screen.queryByTestId('consultation button')).toBeNull();
    });

    it('opened again after asking → the box, no button', async () => {
      mockGet.mockResolvedValue({ ...base, tier: 'prestige', status: 'in_progress', consultationRequestedAt: '2026-11-26T09:00:00Z' });
      await render(<RequestDetailsScreen />);
      expect(await screen.findByText('Consultation requested')).toBeTruthy();
      expect(screen.queryByText('Ask for a consultation')).toBeNull();
    });

    it('a refusal → "Something went wrong — try again"', async () => {
      mockGet.mockResolvedValue(base);
      mockConsult.mockRejectedValue(new ApiError(409, 'CONSULTATION_ALREADY_REQUESTED'));
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      await fireEvent.press(screen.getByTestId('consultation button'));
      expect(await screen.findByText('Something went wrong — try again')).toBeTruthy();
    });
  });

  describe('T-05-10 cancelling', () => {
    it('Registered, In Progress, Approved → the button; Preparing and later → none', async () => {
      for (const status of ['registered', 'in_progress', 'approved'] as const) {
        mockGet.mockResolvedValue({ ...base, status });
        const { unmount } = await render(<RequestDetailsScreen />);
        await screen.findByText('Birthday · Parent');
        expect(screen.getByTestId('cancel button')).toBeTruthy();
        await unmount();
      }
      for (const status of ['preparing', 'ready_for_pickup', 'completed', 'canceled'] as const) {
        mockGet.mockResolvedValue({ ...base, status, timeline: [] });
        const { unmount } = await render(<RequestDetailsScreen />);
        await screen.findByText('Birthday · Parent');
        expect(screen.queryByTestId('cancel button')).toBeNull();
        await unmount();
      }
    });

    it('the question: its texts, no reason; "Keep it" changes nothing', async () => {
      mockGet.mockResolvedValue(base);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      await fireEvent.press(screen.getByTestId('cancel button'));
      expect(screen.getByText('Cancel this gift request?')).toBeTruthy();
      expect(screen.getByText('If you have paid, the payment is refunded in full.')).toBeTruthy();
      expect(screen.getByText('Keep it')).toBeTruthy();
      expect(within(screen.getByTestId('cancel dialog')).queryByRole('text', { name: /reason/i })).toBeNull();
      await fireEvent.press(screen.getByText('Keep it'));
      expect(screen.queryByText('Cancel this gift request?')).toBeNull();
      expect(mockCancel).not.toHaveBeenCalled();
      expect(screen.getByTestId('cancel button')).toBeTruthy();
    });

    it('"Cancel gift request" → cancelled on the server, read again: Canceled, the button gone', async () => {
      mockGet.mockResolvedValue(base);
      mockCancel.mockResolvedValue({ id: 'req-1', status: 'canceled', canceledAt: '2026-11-27T12:00:00Z', payment: null });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      mockGet.mockResolvedValue({
        ...base,
        status: 'canceled',
        timeline: [...base.timeline, { status: 'canceled', reachedAt: '2026-11-27T12:00:00Z' }],
      });
      await fireEvent.press(screen.getByTestId('cancel button'));
      await fireEvent.press(screen.getByTestId('cancel confirm'));
      expect(mockCancel).toHaveBeenCalledWith('req-1');
      expect(await screen.findByTestId('stage Canceled')).toBeTruthy();
      expect(screen.queryByTestId('cancel button')).toBeNull();
      expect(screen.queryByText('Your payment is refunded in full.')).toBeNull();
    });

    it('a refusal (reached Preparing meanwhile) → "Something went wrong — try again"', async () => {
      mockGet.mockResolvedValue(base);
      mockCancel.mockRejectedValue(new ApiError(409, 'CANCEL_NOT_ALLOWED'));
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      await fireEvent.press(screen.getByTestId('cancel button'));
      await fireEvent.press(screen.getByTestId('cancel confirm'));
      expect(await screen.findByText('Something went wrong — try again')).toBeTruthy();
    });
  });
});
