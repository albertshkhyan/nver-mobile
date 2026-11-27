# Nvér

The customer mobile app for Nvér, a luxury gifting concierge. iOS and Android, built with Expo.

What the product has to do lives in `specs/`. That folder is a separate clone of [TheShiftrTech/nver-specs](https://github.com/TheShiftrTech/nver-specs) and is not committed here. Read `specs/README.md` and `specs/CLAUDE.md` before building a feature, and build from the task card.

## Run

```bash
npm install
npx expo start
```

Then open the project in Expo Go, an iOS simulator, or an Android emulator. `npx expo start --web` runs the same navigation in a browser.

While the app is running in development, API calls show up in the [Reactotron](https://github.com/infinitered/reactotron) desktop app, on the timeline: method, URL, request, status, and response. Open Reactotron before starting the app. The iOS simulator connects to `localhost:9090`.

## iOS release

TestFlight builds are made from the command line with Expo Prebuild and fastlane (`yarn ios:doctor`, `yarn ios:release`). Setup, the Apple account steps and every command: [docs/ios-release.md](docs/ios-release.md).

## Specs

Bring the cards up to date with:

```bash
python3 .claude/specs_sync.py
```

`specs/` stays on the team repository. Results of tasks go back there through `python3 specs/team/result.py`, not by editing `main`.
