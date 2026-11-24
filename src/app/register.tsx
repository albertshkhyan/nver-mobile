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
import { register } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import {
  AuthText,
  MaxLength,
  checkEmail,
  checkFullName,
  checkNewPassword,
  failedFields,
} from '@/lib/auth-form';

type Field = 'fullName' | 'email' | 'password';
type Errors = Partial<Record<Field, string>>;

/** Fallback texts for a field named in VALIDATION_FAILED from the server. */
const SERVER_FIELD_TEXT: Record<Field, string> = {
  fullName: AuthText.fullNameEmpty,
  email: AuthText.emailInvalid,
  password: AuthText.passwordShort,
};

/** T-00-09 — the registration screen (Figma 21:4 and its states). */
export default function RegisterScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const { state, run, submit, fail } = useRequest();
  const clear = (field: Field) => setErrors((e) => ({ ...e, [field]: undefined }));

  const onCreate = () =>
    submit(async () => {
      const found: Errors = {
        fullName: checkFullName(fullName),
        email: checkEmail(email),
        password: checkNewPassword(password),
      };
      setErrors(found);
      if (found.fullName || found.email || found.password) return;

      const entered = email.trim();
      try {
        await run(() => register({ fullName: fullName.trim(), email: entered, password }));
        router.push({ pathname: '/verify', params: { email: entered } });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'EMAIL_ALREADY_REGISTERED') {
          setErrors({ email: AuthText.emailRegistered });
          return;
        }
        const fields = failedFields(error).filter((f): f is Field => f in SERVER_FIELD_TEXT);
        if (fields.length) {
          setErrors(Object.fromEntries(fields.map((f) => [f, SERVER_FIELD_TEXT[f]])));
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
          <Button label="Create account" onPress={onCreate} />
          <TextLink
            lead="Already have an account?"
            label="Log in"
            onPress={() => router.replace('/login')}
          />
        </>
      }>
      <ThemedText type="headingM" accessibilityRole="header">
        Create your account
      </ThemedText>
      <View style={styles.form}>
        <TextField
          label="Full name"
          value={fullName}
          onChangeText={(value) => {
            setFullName(value);
            clear('fullName');
          }}
          error={errors.fullName}
          maxLength={MaxLength.fullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
        />
        <TextField
          label="E-mail"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            clear('email');
          }}
          error={errors.email}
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
            clear('password');
          }}
          error={errors.password}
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
