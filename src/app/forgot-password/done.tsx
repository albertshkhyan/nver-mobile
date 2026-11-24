import { router } from 'expo-router';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AuthLayout } from '@/components/ui/auth-layout';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';

/** T-00-11 — "Password changed" (Figma 31:227). Saving the password does not log the customer in. */
export default function PasswordChangedScreen() {
  return (
    <AuthLayout
      gap={Spacing.four}
      bottom={<Button label="Log in" onPress={() => router.dismissTo('/login')} />}>
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="headingM" accessibilityRole="header">
          Password changed
        </ThemedText>
        <ThemedText type="bodyRegular" themeColor="textSecondary">
          Log in with your new password.
        </ThemedText>
      </View>
    </AuthLayout>
  );
}
