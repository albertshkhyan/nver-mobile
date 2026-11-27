import type { ConfigContext, ExpoConfig } from 'expo/config';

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

export default ({ config }: ConfigContext): ExpoConfig => {
  const teamId = process.env.NVER_APPLE_TEAM_ID;

  return {
    ...config,
    name: config.name ?? 'Nvér',
    slug: config.slug ?? 'nver',
    ios: {
      ...config.ios,
      bundleIdentifier: IOS_BUNDLE_IDS[releaseChannel()],
      buildNumber: iosBuildNumber(config.ios?.buildNumber),
      ...(teamId ? { appleTeamId: teamId } : {}),
    },
  };
};
