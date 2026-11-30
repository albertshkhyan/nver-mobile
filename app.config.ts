import type { ConfigContext, ExpoConfig } from 'expo/config';

// Read at build time by Node; the app's TypeScript setup has no Node types.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { existsSync } = require('fs') as { existsSync: (path: string) => boolean };

/**
 * Release identity on top of app.json. `ios/` is generated from this by `expo prebuild` and is
 * never committed, so every native iOS setting that differs per build lives here.
 *
 * NVER_RELEASE_CHANNEL  staging (default) | production — picks the bundle ID. Set by fastlane.
 * NVER_IOS_BUILD_NUMBER CFBundleVersion. Set by fastlane from App Store Connect; "1" otherwise.
 * NVER_APPLE_TEAM_ID    Apple Developer team, written into the Xcode project as DEVELOPMENT_TEAM.
 *
 * With none of them set (`expo start`, `expo run:ios`) the app is the staging app.
 * The bundle IDs are the single source: fastlane reads them back with `expo config`.
 */
const IOS_BUNDLE_IDS = {
  staging: 'com.nver.app.dev',
  production: 'com.nver.app',
} as const;

type ReleaseChannel = keyof typeof IOS_BUNDLE_IDS;

function releaseChannel(): ReleaseChannel {
  const value = process.env.NVER_RELEASE_CHANNEL || 'staging';
  if (value !== 'staging' && value !== 'production') {
    throw new Error(`NVER_RELEASE_CHANNEL must be "staging" or "production", not "${value}".`);
  }
  return value;
}

function iosBuildNumber(fallback: string | undefined): string {
  const value = process.env.NVER_IOS_BUILD_NUMBER;
  if (value === undefined || value === '') return fallback ?? '1';
  if (!/^[1-9]\d*$/.test(value)) {
    throw new Error(`NVER_IOS_BUILD_NUMBER must be a positive whole number, not "${value}".`);
  }
  return value;
}

/**
 * Push notifications (T-09-04) through Firebase Cloud Messaging (Backend T-09-02). The app config
 * files of the team's Firebase project are not committed: put them, per release channel, at
 *   firebase/<channel>/GoogleService-Info.plist   (iOS app of that channel's bundle ID)
 *   firebase/<channel>/google-services.json       (Android app com.nver.app.dev / com.nver.app)
 * Only when both are there does the build include Firebase (the plugins, static frameworks on
 * iOS, the push entitlement). Without them the app builds as before and has no push notifications.
 * The APNs key of the app is uploaded to the Firebase project, not here.
 */
function firebase(channel: ReleaseChannel) {
  const plist = `./firebase/${channel}/GoogleService-Info.plist`;
  const json = `./firebase/${channel}/google-services.json`;
  return existsSync(plist) && existsSync(json) ? { plist, json } : null;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const teamId = process.env.NVER_APPLE_TEAM_ID;
  const channel = releaseChannel();
  const push = firebase(channel);

  return {
    ...config,
    name: config.name ?? 'Nvér',
    slug: config.slug ?? 'nver',
    ios: {
      ...config.ios,
      bundleIdentifier: IOS_BUNDLE_IDS[channel],
      buildNumber: iosBuildNumber(config.ios?.buildNumber),
      ...(teamId ? { appleTeamId: teamId } : {}),
      ...(push
        ? {
            googleServicesFile: push.plist,
            entitlements: {
              ...config.ios?.entitlements,
              'aps-environment': channel === 'production' ? 'production' : 'development',
            },
            infoPlist: {
              ...config.ios?.infoPlist,
              UIBackgroundModes: ['remote-notification'],
            },
          }
        : {}),
    },
    ...(push
      ? {
          android: { ...config.android, googleServicesFile: push.json },
          plugins: [
            ...(config.plugins ?? []),
            '@react-native-firebase/app',
            '@react-native-firebase/messaging',
            // react-native-firebase 27 resolves Firebase through Swift Package Manager, which needs
            // dynamic frameworks: with static ones `pod install` stops (SPM + static linkage).
            ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
          ],
        }
      : {}),
  };
};
