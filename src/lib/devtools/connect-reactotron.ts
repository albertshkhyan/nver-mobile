if (__DEV__) {
  // The console as it is before Reactotron forwards it: the [api] lines of console-log.ts go
  // through it to Metro only, since Reactotron already shows each call in full.
  (globalThis as { __nverMetroLog?: (...args: unknown[]) => void }).__nverMetroLog = console.log.bind(console);
  // Connect before the first screen, so the first request is already on the timeline.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('./reactotron').initReactotron();
}
