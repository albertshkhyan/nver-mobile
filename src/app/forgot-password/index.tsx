import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AuthLayout } from '@/components/ui/auth-layout';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { sendPasswordResetCode } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { AuthText, MaxLength, checkEmail, failedFields } from '@/lib/auth-form';
import { passwordResetFlow } from '@/lib/password-reset-flow';

/** T-00-11 — "Forgot password", the e-mail step (Figma 31:57, 31:69, 31:82, 31:96). */
export default function ForgotPasswordEmailScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const { state, run, submit, fail } = useRequest();

  const onSendCode = () =>
    submit(async () => {
      const found = checkEmail(email);
      setError(found);
      if (found) return;

      const entered = email.trim();
      try {
        await run(() => sendPasswordResetCode({ email: entered }));
        passwordResetFlow.setEmail(entered);
        router.push('/forgot-password/code');
      } catch (e) {
        if (e instanceof ApiError && e.code === 'ACCOUNT_NOT_FOUND')
          return setError(AuthText.emailNoAccount);
        if (failedFields(e).includes('email')) return setError(AuthText.emailInvalid);
        // 429 (also the sixth code within an hour, a state still to be drawn), 503 and the rest.
        fail(e);
      }
    });

  return (
    <AuthLayout
      state={state}
      gap={Spacing.four}
      bottom={<Button label="Send code" onPress={onSendCode} />}>
      <BackButton onPress={() => router.back()} />
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="headingM" accessibilityRole="header">
          Forgot password
        </ThemedText>
        <ThemedText type="bodyRegular" themeColor="textSecondary">
          Enter the e-mail of your account. We will send you a code.
        </ThemedText>
      </View>
      <TextField
        label="E-mail"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setError(undefined);
        }}
        error={error}
        maxLength={MaxLength.email}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
      />
    </AuthLayout>
  );
}
