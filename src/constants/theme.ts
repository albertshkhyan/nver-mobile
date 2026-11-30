/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    // text and background: Figma color/text/primary and color/bg/default (frames 5:4, 5:38)
    text: '#37352F',
    background: '#FFFFFF',
    backgroundElement: '#EFEAE3',
    backgroundSelected: '#E4DDD4',
    // Figma color/text/secondary
    textSecondary: '#787774',
    // Figma color/text/tertiary
    textTertiary: '#9B9A97',
    // Figma color/bg/inverse and color/text/on-accent — the main button
    backgroundInverse: '#37352F',
    textOnInverse: '#FFFFFF',
    // Figma color/bg/subtle — a field that cannot be edited
    backgroundSubtle: '#F7F6F3',
    // Figma color/accent/default — taps such as "Log in", "Send again"
    accent: '#2383E2',
    // Figma color/accent/subtle — "Ask for a consultation"
    accentSubtle: '#DDEBF1',
    // Figma color/danger/default — field errors
    danger: '#E03E3E',
    // Figma color/success/default — "A new code was sent to your e-mail."
    success: '#0F7B6C',
    // Figma color/border/default
    border: '#E9E9E7',
    // Figma color/bg/muted — the skeleton blocks of the standard loading state
    skeleton: '#F1F1EF',
  },
  // The dark palette is not designed in Figma; border and skeleton follow the existing dark surfaces.
  dark: {
    text: '#F7F4EF',
    background: '#141210',
    backgroundElement: '#241F1C',
    backgroundSelected: '#322C28',
    textSecondary: '#B7AFA8',
    textTertiary: '#8A827C',
    backgroundInverse: '#F7F4EF',
    textOnInverse: '#141210',
    backgroundSubtle: '#1C1916',
    accent: '#529CCA',
    accentSubtle: '#1E2D36',
    danger: '#FF7369',
    success: '#4DAB9A',
    border: '#322C28',
    skeleton: '#241F1C',
  },
} as const;

/**
 * The status pills of a gift request (Figma variables color/status/<status>); their text is
 * color/text/primary (charcoal). F-02 BR-16.
 */
export const StatusColors = {
  registered: '#DDEBF1',
  in_progress: '#EAE4F2',
  approved: '#FBF3DB',
  preparing: '#FAEBDD',
  ready_for_pickup: '#DDEDEA',
  completed: '#E9E5E3',
  canceled: '#FBE4E4',
} as const;

/**
 * The state pills of the customer's own review (T-06-06; Figma color/warning/subtle,
 * color/success/subtle, color/danger/subtle); their text is color/text/primary.
 */
export const ReviewStateColors = {
  waiting: '#FBF3DB',
  approved: '#DDEDEA',
  rejected: '#FBE4E4',
} as const;

export const RadiusFull = 9999;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/** Inter, the typeface of the Figma frames. Loaded in the root layout from @expo-google-fonts/inter. */
export const Inter = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
} as const;

/** Corner radii used by the Figma frames. */
export const Radius = {
  small: 4,
  medium: 8,
  large: 12,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  twoHalf: 12,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
