import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Stripe from '@stripe/stripe-react-native';

import { ApiError } from '@/lib/api/client';
import { getPayment, startPayment, type GiftOption } from '@/lib/api/gift-requests';
import { outcomeOfError, outcomeOfStatus, payForGiftOption } from '@/lib/checkout';

jest.mock('expo-linking', () => ({ createURL: (path: string) => `nver://${path}` }));
jest.mock('@/lib/api/gift-requests', () => ({ startPayment: jest.fn(), getPayment: jest.fn() }));
jest.mock('@stripe/stripe-react-native', () => ({
  CaptureMethod: { Manual: 'Manual' },
  PaymentSheet: { LinkDisplay: { NEVER: 'never' } },
  PaymentSheetError: { Failed: 'Failed', Canceled: 'Canceled' },
  initStripe: jest.fn(async () => undefined),
  initPaymentSheet: jest.fn(async () => ({})),
  presentPaymentSheet: jest.fn(async () => ({})),
  confirmPaymentSheetPayment: jest.fn(async () => ({})),
}));

const mockStart = startPayment as jest.MockedFunction<typeof startPayment>;
const mockGetPayment = getPayment as jest.MockedFunction<typeof getPayment>;
const stripe = Stripe as jest.Mocked<typeof Stripe>;

const option: GiftOption = {
  id: 'opt-1',
  title: 'Tea set',
  description: 'Porcelain',
  priceUsd: 1480,
  image: { id: 'img', contentType: 'image/jpeg', sizeBytes: 1, url: '/img' },
  selected: false,
  version: 3,
  createdAt: '2026-11-16T10:00:00Z',
  updatedAt: '2026-11-16T10:00:00Z',
};
const payment = (status: 'pending' | 'succeeded' | 'failed' | 'option_changed', clientSecret: string | null = null) => ({
  id: 'pay-1',
  status,
  giftOptionId: 'opt-1',
  amountUsd: 1480,
  paidAt: status === 'succeeded' ? '2026-11-27T10:00:00Z' : null,
  clientSecret,
});

/** The sheet's confirm runs the confirm handler with a token, as Stripe does. */
let handlerCallback: jest.Mock;
function sheetConfirmsWithToken() {
  stripe.confirmPaymentSheetPayment.mockImplementation(async () => {
    const params = stripe.initPaymentSheet.mock.calls.at(-1)![0] as unknown as {
      intentConfiguration: { confirmationTokenConfirmHandler: (t: { id: string }, cb: (r: unknown) => void) => Promise<void> };
    };
    handlerCallback = jest.fn();
    await params.intentConfiguration.confirmationTokenConfirmHandler({ id: 'ctoken_123' }, handlerCallback);
    return {};
  });
}

describe('T-04-04 the payment', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_STRIPE_PUBLIC_KEY = 'pk_test_123';
    stripe.presentPaymentSheet.mockResolvedValue({} as never);
    sheetConfirmsWithToken();
  });

  it('maps the answers of the server', () => {
    expect(outcomeOfStatus('succeeded')).toBe('succeeded');
    expect(outcomeOfStatus('failed')).toBe('failed');
    expect(outcomeOfStatus('option_changed')).toBe('changed');
    expect(outcomeOfStatus('pending')).toBe('pending');
    expect(outcomeOfError(new ApiError(409, 'GIFT_OPTION_CHANGED'))).toBe('changed');
    expect(outcomeOfError(new ApiError(402, 'PAYMENT_FAILED'))).toBe('failed');
    expect(() => outcomeOfError(new ApiError(503, 'SERVICE_UNAVAILABLE'))).toThrow();
  });

  it('opens the sheet for exactly the price, held (manual capture), and sends the token and the version', async () => {
    mockStart.mockResolvedValue(payment('succeeded'));
    await expect(payForGiftOption('req-1', option)).resolves.toBe('succeeded');
    expect(stripe.initStripe).toHaveBeenCalledWith(expect.objectContaining({ publishableKey: 'pk_test_123' }));
    const params = stripe.initPaymentSheet.mock.calls[0][0] as unknown as {
      customFlow: boolean;
      intentConfiguration: { mode: unknown; paymentMethodTypes: string[] };
    };
    expect(params.customFlow).toBe(true);
    expect(params.intentConfiguration.paymentMethodTypes).toEqual(['card']);
    expect(stripe.initPaymentSheet.mock.calls[0][0]).toMatchObject({ link: { display: 'never' } });
    expect(params.intentConfiguration.mode).toEqual({ amount: 148000, currencyCode: 'USD', captureMethod: 'Manual' });
    expect(mockStart).toHaveBeenCalledWith('req-1', { giftOptionId: 'opt-1', giftOptionVersion: 3, confirmationTokenId: 'ctoken_123' });
  });

  it('the sheet closed without paying → canceled, nothing sent', async () => {
    stripe.presentPaymentSheet.mockResolvedValue({ error: { code: 'Canceled', message: '' } } as never);
    await expect(payForGiftOption('req-1', option)).resolves.toBe('canceled');
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('refused by the server → the changed or failed dialog', async () => {
    mockStart.mockRejectedValueOnce(new ApiError(409, 'GIFT_OPTION_CHANGED'));
    await expect(payForGiftOption('req-1', option)).resolves.toBe('changed');
    mockStart.mockRejectedValueOnce(new ApiError(402, 'PAYMENT_FAILED'));
    await expect(payForGiftOption('req-1', option)).resolves.toBe('failed');
  });

  it('3-D Secure: the clientSecret goes to the sheet, then the payment is read until it is settled', async () => {
    jest.useFakeTimers();
    mockStart.mockResolvedValue(payment('pending', 'pi_secret'));
    mockGetPayment.mockResolvedValueOnce(payment('pending')).mockResolvedValueOnce(payment('succeeded'));
    const result = payForGiftOption('req-1', option);
    await jest.advanceTimersByTimeAsync(5000);
    await expect(result).resolves.toBe('succeeded');
    expect(handlerCallback).toHaveBeenCalledWith({ clientSecret: 'pi_secret' });
    expect(mockGetPayment).toHaveBeenCalledTimes(2);
    jest.useRealTimers();
  });

  it('no publishable key, or a secret one → an error for the standard state, Stripe not opened', async () => {
    delete process.env.EXPO_PUBLIC_STRIPE_PUBLIC_KEY;
    await expect(payForGiftOption('req-1', option)).rejects.toMatchObject({ code: 'NO_STRIPE_KEY' });
    process.env.EXPO_PUBLIC_STRIPE_PUBLIC_KEY = 'sk_test_secret';
    await expect(payForGiftOption('req-1', option)).rejects.toMatchObject({ code: 'NO_STRIPE_KEY' });
    expect(stripe.initStripe).not.toHaveBeenCalled();
    expect(stripe.presentPaymentSheet).not.toHaveBeenCalled();
  });
});
