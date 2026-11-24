import Storage from 'expo-sqlite/kv-store';

const INTRO_SHOWN_KEY = 'nver.intro.shown';

/** The intro screens are shown once; the app remembers it on the phone (T-01-07, F-01 BR-1). */
export function wasIntroShown(): boolean {
  return Storage.getItemSync(INTRO_SHOWN_KEY) === '1';
}

export function rememberIntroShown(): void {
  Storage.setItemSync(INTRO_SHOWN_KEY, '1');
}
