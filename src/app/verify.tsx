import { router, useLocalSearchParams } from 'expo-router';

import { CodeScreen } from '@/components/ui/code-screen';
import { resendVerificationCode, verifyEmail } from '@/lib/api/auth';
import { startSession } from '@/lib/session';

/**
 * T-00-09 — the code screen of the registration. Opened after "Create account", and from the
 * login screen for an account that never entered its code (403 EMAIL_NOT_VERIFIED).
 */
export default function VerifyScreen() {
  const { email = '' } = useLocalSearchParams<{ email: string }>();

  return (
    <CodeScreen
      email={email}
      check={async (code) => {
        const result = await verifyEmail({ email, code });
        // Logged in: the home screen opens (the root layout's guards switch to it).
        await startSession(result);
      }}
      resend={() => resendVerificationCode({ email })}
      onOtherError={(error) => {
        if (error.code === 'ACCOUNT_ALREADY_VERIFIED') {
          router.replace('/login');
          return true;
        }
        return false; // ACCOUNT_NOT_FOUND and any other refusal: the standard error state
      }}
    />
  );
}
