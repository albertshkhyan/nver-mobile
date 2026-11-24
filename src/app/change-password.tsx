import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AuthLayout } from '@/components/ui/auth-layout';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { ApiError } from '@/lib/api/client';
import { changePassword } from '@/lib/api/users';
import { AuthText, MaxLength, checkChangePassword, failedFields } from '@/lib/auth-form';
import { profileFlow } from '@/lib/profile-flow';

type Errors = { current?: string; next?: string };

/**
 * T-01-12 — "Change password" (Figma 99:402, 99:416, 99:432, 99:448, 99:465), opened from the
 * profile with no bar at the bottom. The new password may equal the current one.
 */
export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const { state, run, submit, fail } = useRequest();

  const onSave = () =>
    submit(async () => {
      const found = checkChangePassword(current, next);
      setErrors(found);
      if (found.current || found.next) return;
      try {
        await run(() => changePassword({ currentPassword: current, newPassword: next }));
        // This device stays logged in; the profile shows "Password changed.".
        profileFlow.markPasswordChanged();
        router.back();
      } catch (error) {
        if (error instanceof ApiError && error.code === 'CURRENT_PASSWORD_WRONG') {
          setErrors({ current: AuthText.currentPasswordWrong });
          return;
        }
        if (failedFields(error).includes('newPassword')) {
          setErrors({ next: AuthText.passwordShort });
          return;
        }
        fail(error);
      }
    });

  return (
    <AuthLayout
      state={state}
      gap={Spacing.four}
      bottom={<Button label="Save password" onPress={onSave} />}>
      <BackButton onPress={() => router.back()} />
      <ThemedText type="headingM" accessibilityRole="header">
        Change password
      </ThemedText>
      <View style={styles.form}>
        <TextField
          label="Current password"
          value={current}
          onChangeText={(value) => {
            setCurrent(value);
            setErrors((e) => ({ ...e, current: undefined }));
          }}
          error={errors.current}
          maxLength={MaxLength.password}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
        <TextField
          label="New password"
          value={next}
          onChangeText={(value) => {
            setNext(value);
            setErrors((e) => ({ ...e, next: undefined }));
          }}
          error={errors.next}
          maxLength={MaxLength.password}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
        />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
});
