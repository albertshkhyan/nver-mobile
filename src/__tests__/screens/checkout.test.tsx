import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import CheckoutScreen from '@/app/checkout';
import { getGiftRequest, listGiftOptions, type GiftOption, type GiftRequestDetails } from '@/lib/api/gift-requests';
import { payForGiftOption } from '@/lib/checkout';

jest.mock('expo-router', () => {
  // jest.mock factories cannot use imports.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return {
    router: { back: jest.fn() },
    useLocalSearchParams: () => ({ id: 'req-1', optionId: 'opt-1' }),
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});
jest.mock('@/lib/api/gift-requests', () => ({ getGiftRequest: jest.fn(), listGiftOptions: jest.fn() }));
// Stripe's native module is not in tests; the payment itself is mocked below.
jest.mock('@stripe/stripe-react-native', () => ({
  CaptureMethod: { Manual: 'Manual' },
  PaymentSheet: { LinkDisplay: { NEVER: 'never' } },
  PaymentSheetError: { Failed: 'Failed', Canceled: 'Canceled' },
}));
jest.mock('@/lib/checkout', () => ({
  ...(jest.requireActual('@/lib/checkout') as object),
  payForGiftOption: jest.fn(),
}));

const mockGet = getGiftRequest as jest.MockedFunction<typeof getGiftRequest>;
const mockOptions = listGiftOptions as jest.MockedFunction<typeof listGiftOptions>;
const mockPay = payForGiftOption as jest.MockedFunction<typeof payForGiftOption>;

const details = {
  id: 'req-1',
  status: 'in_progress',
  occasion: 'birthday',
  occasionOther: null,
  recipientRelation: 'parent',
  recipientRelationOther: null,
} as unknown as GiftRequestDetails;
const option: GiftOption = {
  id: 'opt-1',
  title: 'Porcelain tea set for two',
  description: 'Fine porcelain cups, saucers and a teapot.',
  priceUsd: 1480,
  image: { id: 'img', contentType: 'image/jpeg', sizeBytes: 1, url: '/img' },
  selected: false,
  version: 2,
  createdAt: '2026-11-16T10:00:00Z',
  updatedAt: '2026-11-16T10:00:00Z',
};

describe('T-04-04 the checkout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue(details);
    mockOptions.mockResolvedValue([option]);
  });

  it('shows "Checkout", the gift request, the summary with "Total", "Pay $1,480" and the two lines; no order ID', async () => {
    await render(<CheckoutScreen />);
    expect(await screen.findByText('Birthday · Parent')).toBeTruthy();
    expect(screen.getByText('Checkout')).toBeTruthy();
    expect(screen.getByText('Porcelain tea set for two')).toBeTruthy();
    expect(screen.getByText('Total')).toBeTruthy();
    expect(screen.getByText('$1,480')).toBeTruthy();
    expect(screen.getByText('Pay $1,480')).toBeTruthy();
    expect(screen.getByText('Pay by card, Apple Pay or Google Pay.')).toBeTruthy();
    expect(screen.getByText('Secure payment by Stripe.')).toBeTruthy();
    expect(screen.queryByText(/NV-\d+/)).toBeNull();
  });

  it('"×" leaves without paying and without a question', async () => {
    await render(<CheckoutScreen />);
    await screen.findByText('Birthday · Parent');
    await fireEvent.press(screen.getByTestId('checkout close'));
    expect(router.back).toHaveBeenCalled();
    expect(mockPay).not.toHaveBeenCalled();
  });

  it('a payment that succeeds → "Payment successful"; "View gift request" goes back to the request details', async () => {
    mockPay.mockResolvedValue('succeeded');
    await render(<CheckoutScreen />);
    await screen.findByText('Birthday · Parent');
    await fireEvent.press(screen.getByText('Pay $1,480'));
    expect(mockPay).toHaveBeenCalledWith('req-1', option, expect.any(Function));
    expect(await screen.findByText('Payment successful')).toBeTruthy();
    expect(
      screen.getByText('Thank you. Your gift request is approved and your concierge will now prepare your gift.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('View gift request'));
    expect(router.back).toHaveBeenCalled();
  });

  it('a payment that fails → the dialog "Payment failed", no reason, "Back to gift options"', async () => {
    mockPay.mockResolvedValue('failed');
    await render(<CheckoutScreen />);
    await screen.findByText('Birthday · Parent');
    await fireEvent.press(screen.getByText('Pay $1,480'));
    expect(await screen.findByText('Payment failed')).toBeTruthy();
    expect(screen.getByText('Nothing was charged. Please try again or use another way to pay.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Back to gift options'));
    expect(router.back).toHaveBeenCalled();
  });

  it('a changed gift option → "This gift option has changed"; one deleted before the checkout read it → the same', async () => {
    mockPay.mockResolvedValue('changed');
    await render(<CheckoutScreen />);
    await screen.findByText('Birthday · Parent');
    await fireEvent.press(screen.getByText('Pay $1,480'));
    expect(await screen.findByText('This gift option has changed')).toBeTruthy();
    expect(screen.getByText('Nothing was charged. Please look at the gift options again.')).toBeTruthy();
  });

  it('a gift option deleted before the checkout opened → the changed dialog, no "Pay"', async () => {
    mockOptions.mockResolvedValue([]);
    await render(<CheckoutScreen />);
    expect(await screen.findByText('This gift option has changed')).toBeTruthy();
    expect(screen.queryByText(/^Pay \$/)).toBeNull();
  });

  it('Stripe\'s sheet closed without paying → the checkout stays, no dialog', async () => {
    mockPay.mockResolvedValue('canceled');
    await render(<CheckoutScreen />);
    await screen.findByText('Birthday · Parent');
    await fireEvent.press(screen.getByText('Pay $1,480'));
    expect(screen.getByText('Pay $1,480')).toBeTruthy();
    expect(screen.queryByTestId('checkout dialog')).toBeNull();
  });
});
