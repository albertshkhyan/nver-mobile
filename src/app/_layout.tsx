import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from '@expo-google-fonts/inter';
import {
  DarkTheme,
  DefaultTheme,
  router,
  Stack,
  ThemeProvider,
  useGlobalSearchParams,
  usePathname,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { installCrashLogger, logScreen } from '@/lib/devtools/console-log';
import { wasIntroShown } from '@/lib/intro';
import { listenForPushes, registerThisPhone } from '@/lib/push';
import { loadSession, useHadSession, useIsLoggedIn } from '@/lib/session';

SplashScreen.preventAutoHideAsync();
installCrashLogger();

/** Development builds: one [screen] line in the Metro log for each screen that opens. */
function useScreenLog() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const shown = JSON.stringify(params);
  useEffect(() => {
    logScreen(pathname, JSON.parse(shown));
  }, [pathname, shown]);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  const isLoggedIn = useIsLoggedIn();
  const hadSession = useHadSession();
  // Read once per start: the intro stays reachable for the whole first session, and is not
  // offered again on the next start (T-01-07).
  const [introShown] = useState(wasIntroShown);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const ready = (fontsLoaded || fontError != null) && sessionLoaded;
  useScreenLog();

  useEffect(() => {
    loadSession().finally(() => setSessionLoaded(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // T-09-04: while logged in, the phone's push token is on the server (again after every login),
  // and a tap on a push notification opens the request details of its gift request. A tap while
  // logged out opens nothing more than the login screen (not decided on the card — raised with
  // the PM).
  useEffect(() => {
    if (!ready || !isLoggedIn) return;
    registerThisPhone().catch(() => undefined);
    return listenForPushes((id) => router.push({ pathname: '/request/[id]', params: { id } }));
  }, [ready, isLoggedIn]);

  if (!ready) return null;

  // Where the app opens (T-01-07): the first available screen, in this order —
  // logged in → home; first start → intro screen 1; otherwise → login.
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={isLoggedIn}>
          <Stack.Screen name="(tabs)" />
          {/* Opened from the tab screens: the bottom bar is not shown on them (T-01-11). */}
          {/* No swipe back out of the form: leaving goes through "×" and its question (T-02-09). */}
          <Stack.Screen name="new-request" options={{ gestureEnabled: false }} />
          <Stack.Screen name="request/[id]" />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="change-password" />
          {/* The checkout (T-04-04): over the request details, left only with "×" or its buttons. */}
          <Stack.Screen name="checkout" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!isLoggedIn}>
          <Stack.Protected guard={!introShown && !hadSession}>
            <Stack.Screen name="intro" />
          </Stack.Protected>
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="verify" />
          <Stack.Screen name="forgot-password/index" />
          <Stack.Screen name="forgot-password/code" />
          {/* No arrow back on the new password step (T-00-11). */}
          <Stack.Screen name="forgot-password/new-password" options={{ gestureEnabled: false }} />
          <Stack.Screen name="forgot-password/done" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="dev/standard-states" />
          <Stack.Screen name="dev/home" />
          <Stack.Screen name="dev/gift-request-form" options={{ gestureEnabled: false }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
