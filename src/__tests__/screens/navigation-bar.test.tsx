import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { StandardState, StandardStateText, type ScreenState } from '@/components/standard-state/standard-state';
import { Colors } from '@/constants/theme';

/**
 * T-01-11 — the navigation menu. The real bar (src/components/app-tabs.tsx) in a router laid out
 * like src/app: the three screens in the (tabs) group, every screen opened from them outside it.
 */
const page = (name: string) =>
  function Page() {
    return <Text>{`screen ${name}`}</Text>;
  };

const routes = (homeState: ScreenState = 'ready') => ({
  '(tabs)/_layout': AppTabs,
  '(tabs)/index': () => <StandardState state={homeState}>{page('home')()}</StandardState>,
  '(tabs)/gift-requests': page('my gift requests'),
  '(tabs)/profile': page('profile'),
  'request/[id]': page('request details'),
  'new-request': page('gift request form'),
  'chat/[id]': page('chat'),
  checkout: page('checkout'),
  'change-password': page('change password'),
});

const LABELS = ['Home', 'My Gift Requests', 'Profile'];

const tabs = () => screen.queryAllByRole('tab');
const selected = () =>
  tabs()
    .filter((t) => t.props.accessibilityState?.selected)
    .map((t) => t.props.accessibilityLabel);
const labelColour = (label: string) => {
  const style = [screen.getByText(label).props.style].flat(Infinity).filter(Boolean);
  return Object.assign({}, ...style).color;
};

afterEach(() => {
  jest.useRealTimers();
});

describe('T-01-11 the navigation menu', () => {
  it('1–2. three items in this sequence, each with its label, and none for the chat', async () => {
    await renderRouter(routes(), { initialUrl: '/' });
    expect(tabs().map((t) => t.props.accessibilityLabel)).toEqual(LABELS);
    for (const label of LABELS) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText(/chat/i)).toBeNull();
  });

  it('3–4. a tap opens its screen, and only that item is dark', async () => {
    await renderRouter(routes(), { initialUrl: '/' });
    const open = async (label: string, text: string) => {
      await fireEvent.press(screen.getByRole('tab', { name: label }));
      expect(screen.getByText(text)).toBeTruthy();
      expect(selected()).toEqual([label]);
      for (const other of LABELS) {
        expect(labelColour(other)).toBe(other === label ? Colors.light.text : Colors.light.textSecondary);
      }
    };
    expect(selected()).toEqual(['Home']);
    await open('My Gift Requests', 'screen my gift requests');
    await open('Profile', 'screen profile');
    await open('Home', 'screen home');
  });

  it.each([
    ['/request/1', 'screen request details'],
    ['/new-request', 'screen gift request form'],
    ['/chat/1', 'screen chat'],
    ['/checkout', 'screen checkout'],
    ['/change-password', 'screen change password'],
  ])('5. no bar on %s', async (url, text) => {
    await renderRouter(routes(), { initialUrl: '/' });
    expect(tabs()).toHaveLength(3);
    await testRouter.push(url);
    expect(screen.getByText(text)).toBeTruthy();
    expect(tabs()).toHaveLength(0);
  });

  it.each(['loading', 'failed', 'offline'] as const)('6. the bar stays in the %s state', async (state) => {
    await renderRouter(routes(state), { initialUrl: '/' });
    if (state === 'loading') expect(screen.getByTestId('standard-state-loading')).toBeTruthy();
    else expect(screen.getByText(StandardStateText[state])).toBeTruthy();
    expect(tabs().map((t) => t.props.accessibilityLabel)).toEqual(LABELS);
  });
});
