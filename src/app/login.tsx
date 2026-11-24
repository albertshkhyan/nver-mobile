import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AuthLayout } from '@/components/ui/auth-layout';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { login } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { AuthText, MaxLength, checkLoginFields, failedFields } from '@/lib/auth-form';
import { startSession } from '@/lib/session';

type Errors = { email?: string; password?: string };

/** T-00-10 — the login screen (Figma 28:4, 28:21, 28:40). */
export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  // "Wrong e-mail or password." stands under the password, and both fields get a red border
  // (T-00-02 Result, Figma "Login - Wrong e-mail or password"). Editing either field clears the border.
  const [wrongCredentials, setWrongCredentials] = useState(false);
  const { state, run, submit, fail } = useRequest();

  const onLogin = () =>
    submit(async () => {
      const found = checkLoginFields(email, password);
      setErrors(found);
      setWrongCredentials(false);
      if (found.email || found.password) return;

      const entered = email.trim();
      try {
        const result = await run(() => login({ email: entered, password }));
        // Logged in: the home screen opens (the root layout's guards switch to it).
        await startSession(result);
      } catch (error) {
        if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
          // One text for a wrong password, an e-mail with no account and an admin (F-00 BR-21).
          setErrors({ password: AuthText.wrongCredentials });
          setWrongCredentials(true);
          return;
        }
        if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
          // A new code has been sent: the code screen of the registration opens.
          router.push({ pathname: '/verify', params: { email: entered } });
          return;
        }
        // A field the server refused: its text under that field (F-00 BR-25).
        const fields = failedFields(error);
        if (fields.includes('email') || fields.includes('password')) {
          setErrors({
            email: fields.includes('email') ? AuthText.emailInvalid : undefined,
            password: fields.includes('password') ? AuthText.passwordLoginEmpty : undefined,
          });
          return;
        }
        fail(error);
      }
    });

  return (
    <AuthLayout
      state={state}
      bottom={
        <>
          <Button label="Log in" onPress={onLogin} />
          <TextLink
            lead="Don’t have an account?"
            label="Create account"
            onPress={() => router.replace('/register')}
          />
        </>
      }>
      <ThemedText type="headingM" accessibilityRole="header">
        Log in
      </ThemedText>
      <View style={styles.form}>
        <TextField
          label="E-mail"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            setErrors((e) => ({ ...e, email: undefined }));
            setWrongCredentials(false);
          }}
          error={errors.email}
          invalid={wrongCredentials}
          maxLength={MaxLength.email}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setErrors((e) => ({ ...e, password: undefined }));
            setWrongCredentials(false);
          }}
          error={errors.password}
          maxLength={MaxLength.password}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
        <TextLink label="Forgot password" onPress={() => router.push('/forgot-password')} />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
    alignItems: 'stretch',
  },
});
