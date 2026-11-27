/**
 * Stand-in for '@stripe/stripe-react-native' on web, which the package does not support. Nvér pays only
 * in the mobile app; here the sheet never opens, so "Pay …" ends in the standard error.
 */
import type * as Native from '@stripe/stripe-react-native';

export const CaptureMethod = { Manual: 'Manual', Automatic: 'Automatic' } as unknown as typeof Native.CaptureMethod;
export const PaymentSheetError = { Failed: 'Failed', Canceled: 'Canceled', Timeout: 'Timeout' } as unknown as typeof Native.PaymentSheetError;
export const PaymentSheet = { LinkDisplay: { AUTOMATIC: 'automatic', NEVER: 'never' } } as unknown as typeof Native.PaymentSheet;

const unsupported = { error: { code: 'Failed', message: 'Stripe is not available on web' } } as never;
export const initStripe: typeof Native.initStripe = async () => {};
export const initPaymentSheet: typeof Native.initPaymentSheet = async () => unsupported;
export const presentPaymentSheet: typeof Native.presentPaymentSheet = async () => unsupported;
export const confirmPaymentSheetPayment: typeof Native.confirmPaymentSheetPayment = async () => unsupported;
