import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AuthLayout } from '@/components/ui/auth-layout';
import { BackButton } from '@/components/ui/back-button';
import { CodeInput, type CodeInputProps } from '@/components/ui/code-input';
import { TextLink } from '@/components/ui/text-link';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { ApiError } from '@/lib/api/client';
import { AuthText } from '@/lib/auth-form';

export type CodeScreenProps = {
  email: string;
  /** Checks the code; resolves when it is right. */
  check: (code: string) => Promise<void>;
  /** "Send again". */
  resend: () => Promise<unknown>;
  /**
   * A refusal this screen has no line for. Return true when it was handled (for example by
   * opening another screen); otherwise the standard error state shows.
   */
  onOtherError?: (error: ApiError) => boolean;
  /** Open with "This code no longer works. Send a new code." shown (F-00 BR-22). */
  codeExpired?: boolean;
};

/**
 * The code screen shared by the registration (T-00-09) and "Forgot password" (T-00-11):
 * Figma 25:146 / 31:110 and their states. The sixth digit checks the code at once.
 */
export function CodeScreen({ email, check, resend, onOtherError, codeExpired }: CodeScreenProps) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<CodeInputProps['message']>(
    codeExpired ? { kind: 'error', text: AuthText.codeNoLongerValid } : undefined,
  );
  const { state, run, submit, fail } = useRequest();

  const handle = (error: unknown) => {
    if (error instanceof ApiError) {
      if (error.code === 'CODE_WRONG')
        return setMessage({ kind: 'error', text: AuthText.codeWrong });
      if (error.code === 'CODE_NO_LONGER_VALID') {
        return setMessage({ kind: 'error', text: AuthText.codeNoLongerValid });
      }
      if (onOtherError?.(error)) return;
    }
    fail(error);
  };

  const onComplete = (entered: string) =>
    submit(async () => {
      try {
        await run(() => check(entered));
      } catch (error) {
        handle(error);
      }
    });

  const onSendAgain = () =>
    submit(async () => {
      try {
        await run(resend);
        // Figma 25:164 / 31:128 ("New code sent") show the boxes empty again.
        setCode('');
        setMessage({ kind: 'success', text: AuthText.codeResent });
      } catch (error) {
        handle(error);
      }
    });

  return (
    <AuthLayout state={state} gap={Spacing.four}>
      <BackButton onPress={() => router.back()} />
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="headingM" accessibilityRole="header">
          Enter the code
        </ThemedText>
        <ThemedText type="bodyRegular" themeColor="textSecondary">
          {`We sent a 6-digit code to ${email}.`}
        </ThemedText>
      </View>
      <CodeInput value={code} onChange={setCode} onComplete={onComplete} message={message} />
      <TextLink lead="Didn’t get the code?" label="Send again" onPress={onSendAgain} />
    </AuthLayout>
  );
}
