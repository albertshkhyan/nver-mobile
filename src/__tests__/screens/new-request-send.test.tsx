import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import NewRequestScreen from '@/app/new-request';
import { ApiError } from '@/lib/api/client';
import { createGiftRequest } from '@/lib/api/gift-requests';
import { formatOccasionDate } from '@/lib/gift-request-format';
import {
  EMPTY_ANSWERS,
  firstInvalidStep,
  linkText,
  newFormId,
  occasionText,
  toGiftRequestPayload,
  validateStep,
  type GiftRequestAnswers,
} from '@/lib/gift-request-form';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useFocusEffect: jest.fn(),
}));

jest.mock('@/components/gift-request-form/date-wheel', () => {
  // jest.mock factories cannot use imports.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  return {
    DateWheel: ({ onChange }: { onChange: (d: Date) => void }) => (
      <Pressable testID="wheel" onPress={() => onChange(new Date(2099, 0, 3))}>
        <Text>wheel</Text>
      </Pressable>
    ),
  };
});

jest.mock('@/lib/api/gift-requests', () => ({ createGiftRequest: jest.fn() }));
const mockCreate = createGiftRequest as jest.MockedFunction<typeof createGiftRequest>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const complete: GiftRequestAnswers = {
  ...EMPTY_ANSWERS,
  occasion: 'birthday',
  occasionDate: '2099-01-03',
  recipientRelation: 'parent',
  recipientAge: '58',
  likes: ' Gardening ',
  inspirationLinks: ['https://example.com/watch'],
  tier: 'signature',
};

describe('T-02-11 and T-02-12 — the model', () => {
  it('step 5 needs a tier', () => {
    expect(validateStep(5, EMPTY_ANSWERS)).toEqual({ tier: 'Choose a gifting tier.' });
    expect(validateStep(5, complete)).toEqual({});
  });

  it('finds the first step that is not complete', () => {
    expect(firstInvalidStep(complete)).toBeNull();
    expect(firstInvalidStep({ ...complete, tier: null })).toBe(5);
    expect(firstInvalidStep({ ...complete, likes: '' })).toBe(3);
  });

  it('builds the data of POST /gift-requests with the formId, the tier and the phone time zone', () => {
    expect(toGiftRequestPayload(complete, 'form-1', 'Asia/Yerevan')).toEqual({
      formId: 'form-1',
      occasion: 'birthday',
      occasionDate: '2099-01-03',
      timeZone: 'Asia/Yerevan',
      recipientRelation: 'parent',
      recipientAge: 58,
      recipientGender: null,
      likes: 'Gardening',
      inspirationLinks: ['https://example.com/watch'],
      tier: 'signature',
    });
  });

  it('writes the Summary values as the frames do', () => {
    expect(formatOccasionDate('2027-01-03')).toBe('3 January 2027');
    expect(linkText('https://example.com/silk-scarf-collection')).toBe('example.com/silk-scarf-collection');
    expect(occasionText({ ...complete, occasion: 'other', occasionOther: ' Promotion ' })).toBe('Promotion');
  });

  it('makes a UUID v4 for a form', () => {
    expect(newFormId()).toMatch(UUID);
    expect(newFormId()).not.toBe(newFormId());
  });
});

describe('T-02-11 and T-02-12 — the screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /** Steps 1 to 4 with the required answers and one link; ends on step 5. */
  async function toStepFive() {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByTestId('chip Birthday'));
    await fireEvent.press(screen.getByTestId('date field'));
    await fireEvent.press(screen.getByTestId('wheel'));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent.press(screen.getByText('Next'));
    await fireEvent.press(screen.getByTestId('chip Parent'));
    await fireEvent.changeText(screen.getByTestId('Age input'), '58');
    await fireEvent.press(screen.getByText('Next'));
    await fireEvent.changeText(screen.getByTestId('What they like input'), 'Gardening');
    await fireEvent.press(screen.getByText('Next'));
    await fireEvent.changeText(screen.getByTestId('link input'), 'example.com/watch');
    await fireEvent.press(screen.getByTestId('link add'));
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Step 5 of 6')).toBeTruthy();
  }

  it('step 5 shows the three tiers word for word, needs one, and selects one only', async () => {
    await toStepFive();
    expect(screen.getByText('Gifting tier')).toBeTruthy();
    for (const [name, text, budget] of [
      ['Classic', 'A refined gift for a special occasion.', 'Up to $1,000'],
      ['Signature', 'A distinctive gift, with a consultation with your concierge if you wish.', '$1,000 to $3,000'],
      ['Prestige', 'Our most exclusive gifts, with a consultation with your concierge if you wish.', 'Over $3,000'],
    ]) {
      expect(screen.getByText(name)).toBeTruthy();
      expect(screen.getByText(text)).toBeTruthy();
      expect(screen.getByText(budget)).toBeTruthy();
    }
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Choose a gifting tier.')).toBeTruthy();
    expect(screen.getByText('Step 5 of 6')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('tier Signature'));
    expect(screen.queryByText('Choose a gifting tier.')).toBeNull();
    await fireEvent.press(screen.getByTestId('tier Prestige'));
    expect(screen.getByTestId('tier Prestige').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('tier Signature').props.accessibilityState.selected).toBe(false);

    // Back to step 4 and forward again keeps the tier.
    await fireEvent.press(screen.getByText('Back'));
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByTestId('tier Prestige').props.accessibilityState.selected).toBe(true);
  });

  it('the Summary shows the answers, leaves empty ones out, and "Edit" opens the step', async () => {
    await toStepFive();
    await fireEvent.press(screen.getByTestId('tier Signature'));
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Step 6 of 6')).toBeTruthy();
    expect(screen.getByText('Summary')).toBeTruthy();
    expect(screen.getByText('Birthday')).toBeTruthy();
    expect(screen.getByText('3 January 2099')).toBeTruthy();
    expect(screen.getByText('Parent')).toBeTruthy();
    expect(screen.getByText('58')).toBeTruthy();
    expect(screen.getByText('Gardening')).toBeTruthy();
    expect(screen.getByText('example.com/watch')).toBeTruthy();
    expect(screen.getByText('Signature')).toBeTruthy();
    expect(screen.getByText('$1,000 to $3,000')).toBeTruthy();
    // Left empty: not shown.
    for (const label of ['Gender', 'Hobbies', 'What to avoid', 'Photos']) expect(screen.queryByText(label)).toBeNull();
    // "Send gift request" only on the Summary; no "Next" there.
    expect(screen.getByText('Send gift request')).toBeTruthy();
    expect(screen.queryByText('Next')).toBeNull();

    await fireEvent.press(screen.getByTestId('edit Recipient'));
    expect(screen.getByText('Step 2 of 6')).toBeTruthy();
    expect(screen.getByTestId('Age input').props.value).toBe('58');
    expect(screen.queryByText('Send gift request')).toBeNull();
  });

  it('sends once and opens the request details; a failed try keeps the form and resends the same formId', async () => {
    await toStepFive();
    await fireEvent.press(screen.getByTestId('tier Classic'));
    await fireEvent.press(screen.getByText('Next'));

    mockCreate.mockRejectedValueOnce(new ApiError(0, 'TIMEOUT'));
    await fireEvent.press(screen.getByText('Send gift request'));
    expect(mockCreate).toHaveBeenCalledTimes(1);
    const firstData = mockCreate.mock.calls[0][0] as { formId: string; tier: string; timeZone: string };
    expect(firstData.formId).toMatch(UUID);
    expect(firstData.tier).toBe('classic');
    expect(typeof firstData.timeZone).toBe('string');
    expect(router.replace).not.toHaveBeenCalled();

    // The standard error state gives the Summary back by itself after a pause.
    await act(async () => {
      jest.advanceTimersByTime?.(5_000);
    });

    mockCreate.mockResolvedValueOnce({ id: 'new-id', status: 'registered', createdAt: '2026-11-27T10:00:00Z' });
    await fireEvent.press(await screen.findByText('Send gift request', {}, { timeout: 6_000 }));
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect((mockCreate.mock.calls[1][0] as { formId: string }).formId).toBe(firstData.formId);
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/request/[id]', params: { id: 'new-id' } });
  }, 15_000);
});
