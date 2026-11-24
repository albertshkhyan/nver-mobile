import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { AuthLayout } from '@/components/ui/auth-layout';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { setNewPassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { AuthText, MaxLength, checkNewPassword, failedFields } from '@/lib/auth-form';
import { passwordResetFlow } from '@/lib/password-reset-flow';

/** T-00-11 — "Forgot password", the new password step (Figma 31:197, 31:206, 31:216). No arrow back. */
export default function NewPasswordScreen() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const { state, run, submit, fail } = useRequest();

  const onSave = () =>
    submit(async () => {
      const found = checkNewPassword(password);
      setError(found);
      if (found) return;

      const { email, code } = passwordResetFlow.get();
      try {
        await run(() => setNewPassword({ email, code, newPassword: password }));
        passwordResetFlow.clear();
        router.replace('/forgot-password/done');
      } catch (e) {
        if (failedFields(e).includes('newPassword')) return setError(AuthText.passwordShort);
        if (e instanceof ApiError && e.code === 'CODE_NO_LONGER_VALID') {
          // F-00 BR-22: the text for a code that no longer works, and the code step again.
          passwordResetFlow.markCodeExpired();
          router.back();
          return;
        }
        fail(e);
      }
    });

  return (
    <AuthLayout
      state={state}
      gap={Spacing.four}
      bottom={<Button label="Save password" onPress={onSave} />}>
      <ThemedText type="headingM" accessibilityRole="header">
        Set a new password
      </ThemedText>
      <TextField
        label="New password"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setError(undefined);
        }}
        error={error}
        maxLength={MaxLength.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
    </AuthLayout>
  );
}
