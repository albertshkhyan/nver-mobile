import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { CodeScreen } from '@/components/ui/code-screen';
import { checkPasswordResetCode, sendPasswordResetCode } from '@/lib/api/auth';
import { passwordResetFlow } from '@/lib/password-reset-flow';

/** T-00-11 — "Forgot password", the code step (Figma 31:110, 31:128, 31:147, 31:172). */
export default function ForgotPasswordCodeScreen() {
  const { email } = passwordResetFlow.get();
  const [expiredNotice, setExpiredNotice] = useState(0);

  // Back from the new password step because the code stopped working (F-00 BR-22).
  useFocusEffect(
    useCallback(() => {
      if (passwordResetFlow.takeCodeExpired()) setExpiredNotice((n) => n + 1);
    }, []),
  );

  return (
    <CodeScreen
      key={expiredNotice}
      codeExpired={expiredNotice > 0}
      email={email}
      check={async (code) => {
        await checkPasswordResetCode({ email, code });
        // The code is kept for the next step and sent again with the new password.
        passwordResetFlow.setCode(code);
        router.push('/forgot-password/new-password');
      }}
      resend={() => sendPasswordResetCode({ email })}
    />
  );
}
