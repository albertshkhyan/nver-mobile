import * as Linking from 'expo-linking';
import {
  CaptureMethod,
  PaymentSheet,
  PaymentSheetError,
  confirmPaymentSheetPayment,
  initPaymentSheet,
  initStripe,
  presentPaymentSheet,
} from '@/lib/stripe';

import { ApiError, USE_MOCK_API } from '@/lib/api/client';
import { getPayment, startPayment, type GiftOption, type Payment, type PaymentStatus } from '@/lib/api/gift-requests';

/**
 * The payment of a gift option in the checkout (T-04-04, the Result of T-04-02).
 *
 * "Pay …" opens Stripe's payment sheet (card, and Apple Pay or Google Pay where the phone has
 * them). The sheet runs in its custom flow with a deferred intent: it only collects the way to
 * pay and makes a ConfirmationToken; the app sends that token to the server, which holds the exact
 * price, checks that the gift option is still the one the checkout showed, and takes the money.
 * Only the server's answer decides the outcome (F-04 BR-2): the app's word never makes a gift
 * request Approved. When the bank asks for 3-D Secure, the server gives a clientSecret, the sheet
 * finishes it, and the app reads the payment until it is not pending.
 */

/** What the checkout shows after "Pay …". */
export type CheckoutOutcome =
  /** "Payment successful". */
  | 'succeeded'
  /** The dialog "Payment failed" — one message, whatever the reason (F-04 BR-7). */
  | 'failed'
  /** The dialog "This gift option has changed" (F-04 BR-10). */
  | 'changed'
  /** Stripe's sheet was closed without paying: the checkout stays as it was (not decided — PM). */
  | 'canceled';

export const CheckoutText = {
  successTitle: 'Payment successful',
  successText: 'Thank you. Your gift request is approved and your concierge will now prepare your gift.',
  failedTitle: 'Payment failed',
  failedText: 'Nothing was charged. Please try again or use another way to pay.',
  changedTitle: 'This gift option has changed',
  changedText: 'Nothing was charged. Please look at the gift options again.',
  back: 'Back to gift options',
  payWays: 'Pay by card, Apple Pay or Google Pay.',
  stripe: 'Secure payment by Stripe.',
} as const;

/** The outcome of a payment the server answered with. */
export function outcomeOfStatus(status: PaymentStatus): CheckoutOutcome | 'pending' {
  if (status === 'succeeded') return 'succeeded';
  if (status === 'option_changed') return 'changed';
  if (status === 'failed') return 'failed';
  return 'pending';
}

/**
 * A refusal of POST …/payments: 409 GIFT_OPTION_CHANGED → its dialog; 402 PAYMENT_FAILED → "Payment
 * failed". Anything else (503 with no Stripe keys, 409 GIFT_REQUEST_NOT_IN_PROGRESS, no connection)
 * has no text of its own and is thrown, for the standard state of the screen.
 */
export function outcomeOfError(error: unknown): CheckoutOutcome {
  if (error instanceof ApiError && error.code === 'GIFT_OPTION_CHANGED') return 'changed';
  if (error instanceof ApiError && error.code === 'PAYMENT_FAILED') return 'failed';
  throw error;
}

/** How long, and how often, a pending payment is read after 3-D Secure. */
const POLL_EVERY_MS = 1500;
const POLL_FOR_MS = 60_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitUntilSettled(giftRequestId: string, payment: Payment): Promise<CheckoutOutcome> {
  let current = payment;
  const until = Date.now() + POLL_FOR_MS;
  while (outcomeOfStatus(current.status) === 'pending') {
    // A 3-D Secure left unfinished keeps the hold uncaptured: nothing is charged, so after the wait
    // the checkout shows "Payment failed" (what to show then is not decided — raised with the PM).
    if (Date.now() > until) return 'failed';
    await sleep(POLL_EVERY_MS);
    current = await getPayment(giftRequestId, current.id);
  }
  return outcomeOfStatus(current.status) as CheckoutOutcome;
}

/** The Stripe settings the app needs; the publishable key is public by design (pk_…). */
function stripeSettings() {
  const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLIC_KEY;
  // Only a publishable key belongs in the app; a secret key (sk_…, rk_…) is refused.
  if (!publishableKey || !publishableKey.startsWith('pk_')) throw new ApiError(0, 'NO_STRIPE_KEY');
  // The country of the Stripe account is not settled yet (T-04-02 Result); until it is, Apple Pay
  // and Google Pay are offered only when EXPO_PUBLIC_STRIPE_MERCHANT_COUNTRY is set.
  const country = process.env.EXPO_PUBLIC_STRIPE_MERCHANT_COUNTRY || null;
  return { publishableKey, country };
}

/**
 * Pays for the gift option. `track` wraps the calls to the server, so the screen shows its loading
 * state only while the server works — not while the customer is in Stripe's sheet.
 */
export async function payForGiftOption(
  giftRequestId: string,
  option: GiftOption,
  track: <T>(call: () => Promise<T>) => Promise<T> = (call) => call(),
): Promise<CheckoutOutcome> {
  const send = (confirmationTokenId: string) =>
    track(() =>
      startPayment(giftRequestId, {
        giftOptionId: option.id,
        giftOptionVersion: option.version,
        confirmationTokenId,
      }),
    );
  const settle = (payment: Payment) => track(() => waitUntilSettled(giftRequestId, payment));

  // The mock API has no Stripe account: in development it is paid with a stand-in token. With
  // EXPO_PUBLIC_MOCK_STRIPE_SHEET=1 (and a test key) Stripe's real sheet opens and the mock answers.
  if (USE_MOCK_API && process.env.EXPO_PUBLIC_MOCK_STRIPE_SHEET !== '1') {
    try {
      const paid = await send('ctoken_mock');
      return settle(paid);
    } catch (error) {
      return outcomeOfError(error);
    }
  }

  const { publishableKey, country } = stripeSettings();
  await initStripe({ publishableKey, merchantIdentifier: process.env.EXPO_PUBLIC_APPLE_MERCHANT_ID });

  // What the server answered in the sheet's confirm handler (set there, read after the sheet).
  const answer: { value: { payment: Payment & { clientSecret: string | null } } | { error: unknown } | null } = {
    value: null,
  };
  const init = await initPaymentSheet({
    merchantDisplayName: 'Nvér',
    customFlow: true,
    returnURL: Linking.createURL('stripe-redirect'),
    // No Stripe Link (its saved cards and bank): a card, Apple Pay or Google Pay only (F-04 BR-13).
    link: { display: PaymentSheet.LinkDisplay.NEVER },
    ...(country ? { applePay: { merchantCountryCode: country }, googlePay: { merchantCountryCode: country, testEnv: __DEV__ } } : {}),
    intentConfiguration: {
      // The exact price, in cents, held first and taken by the server (T-04-02).
      mode: { amount: Math.round(option.priceUsd * 100), currencyCode: 'USD', captureMethod: CaptureMethod.Manual },
      // A card only, and Apple Pay or Google Pay where the phone has them, which pay by card
      // (F-04 BR-13); not whatever else the Stripe account has turned on (Link, Cash App, bank).
      paymentMethodTypes: ['card'],
      confirmationTokenConfirmHandler: async (token, intentCreationCallback) => {
        try {
          const payment = await send(token.id);
          answer.value = { payment };
          if (payment.status === 'pending' && payment.clientSecret) {
            // 3-D Secure: the sheet finishes it with the clientSecret.
            intentCreationCallback({ clientSecret: payment.clientSecret });
          } else {
            // Settled on the server: nothing left for the sheet to do. Its confirm call ends with
            // this; the outcome is the server's answer, read below.
            intentCreationCallback({ error: { code: PaymentSheetError.Failed, message: 'settled' } });
          }
        } catch (error) {
          answer.value = { error };
          intentCreationCallback({ error: { code: PaymentSheetError.Failed, message: 'refused' } });
        }
      },
    },
  });
  if (init.error) throw new ApiError(0, 'STRIPE_INIT_FAILED', init.error);

  // The customer chooses how to pay; closing the sheet pays nothing.
  const presented = await presentPaymentSheet();
  if (presented.error) {
    if (presented.error.code === PaymentSheetError.Canceled) return 'canceled';
    throw new ApiError(0, 'STRIPE_SHEET_FAILED', presented.error);
  }

  const confirmed = await confirmPaymentSheetPayment();
  const settled = answer.value;
  if (!settled) {
    // The token never reached the server (the sheet failed before): nothing was charged.
    if (confirmed.error?.code === PaymentSheetError.Canceled) return 'canceled';
    return 'failed';
  }
  if ('error' in settled) return outcomeOfError(settled.error);
  return settle(settled.payment);
}
