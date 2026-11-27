import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ProfileContent, ProfileSkeleton } from '@/components/profile-content';
import { StandardState } from '@/components/standard-state';
import { ThemedView } from '@/components/themed-view';
import { useRequest } from '@/hooks/use-request';
import { useScreenData } from '@/hooks/use-screen-data';
import { logout } from '@/lib/api/auth';
import { getMe, updateName } from '@/lib/api/users';
import { AuthText, checkFullName, failedFields } from '@/lib/auth-form';
import { profileFlow } from '@/lib/profile-flow';
import { unregisterThisPhone } from '@/lib/push';
import { endSession, getSession } from '@/lib/session';

/** T-01-12 — the user profile (Figma 98:1168, 98:1219, 99:367, 99:482). */
export default function ProfileScreen() {
  const { data, state: loadState } = useScreenData(getMe);
  const { state: saveState, run, submit, fail } = useRequest();
  const [edited, setEdited] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string>();
  const [nameSaved, setNameSaved] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);

  // Back from "Change password" after the password was saved.
  useFocusEffect(
    useCallback(() => {
      setPasswordChanged(profileFlow.takePasswordChanged());
    }, []),
  );

  const name = edited ?? data?.fullName ?? '';

  const onSave = () =>
    submit(async () => {
      const found = checkFullName(name);
      setNameError(found);
      setNameSaved(false);
      if (found) return; // the old name is kept; nothing is sent
      try {
        const saved = await run(() => updateName(name.trim()));
        setEdited(saved.fullName);
        setNameSaved(true);
      } catch (error) {
        if (failedFields(error).includes('fullName')) return setNameError(AuthText.fullNameEmpty);
        fail(error);
      }
    });

  const onLogOut = () =>
    submit(async () => {
      const { refreshToken } = getSession();
      // T-09-04: the phone gives its push token back first, while it is still logged in.
      await unregisterThisPhone();
      try {
        if (refreshToken) await logout(refreshToken);
      } catch {
        // Not decided on the card what happens when the logout call cannot reach the server.
        // The phone forgets the login anyway, so the customer is logged out here.
      }
      await endSession(); // the root layout's guards open the login screen
    });

  const state = loadState !== 'ready' ? loadState : saveState;

  return (
    <ThemedView style={styles.screen}>
      <StandardState state={state} skeleton={<ProfileSkeleton />}>
        {data ? (
          <ProfileContent
            name={name}
            email={data.email}
            onNameChange={(value) => {
              setEdited(value);
              setNameError(undefined);
              setNameSaved(false);
            }}
            onSave={onSave}
            onChangePassword={() => {
              setPasswordChanged(false);
              router.push('/change-password');
            }}
            onLogOut={onLogOut}
            nameError={nameError}
            nameSaved={nameSaved}
            passwordChanged={passwordChanged}
          />
        ) : null}
      </StandardState>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
