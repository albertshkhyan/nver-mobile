// T-09-04: the Firebase native packages are linked only into a build that has the Firebase app
// config files (see app.config.ts, firebase/<channel>/). Without them the app builds as before,
// with no push notifications, and Firebase does not ask for static frameworks on iOS.
const { existsSync } = require('node:fs');
const path = require('node:path');

const channel = process.env.NVER_RELEASE_CHANNEL || 'staging';
const dir = path.join(__dirname, 'firebase', channel);
const withFirebase =
  existsSync(path.join(dir, 'GoogleService-Info.plist')) && existsSync(path.join(dir, 'google-services.json'));

const off = { platforms: { ios: null, android: null } };

module.exports = {
  dependencies: withFirebase ? {} : { '@react-native-firebase/app': off, '@react-native-firebase/messaging': off },
};
