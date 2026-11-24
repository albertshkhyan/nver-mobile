if (__DEV__) {
  // Connect before the first screen, so the first request is already on the timeline.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('./reactotron').initReactotron();
}
