import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, Inter, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?:
    | 'default'
    | 'body'
    | 'bodyRegular'
    | 'bodySemiBold'
    | 'bodySMedium'
    | 'bodySRegular'
    | 'caption'
    | 'captionMedium'
    | 'headingS'
    | 'headingM'
    | 'headingL'
    | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  /** Figma text style Body/Medium: Inter Medium 16/24 */
  body: {
    fontFamily: Inter.medium,
    fontSize: 16,
    lineHeight: 24,
  },
  /** Figma text style Body/Regular: Inter Regular 16/24 */
  bodyRegular: {
    fontFamily: Inter.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  /** Figma text style Body S/Medium: Inter Medium 14/20 */
  bodySMedium: {
    fontFamily: Inter.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  /** Figma text style Body S/Regular: Inter Regular 14/20 */
  bodySRegular: {
    fontFamily: Inter.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  /** Figma text style Caption/Regular: Inter Regular 12/16 */
  caption: {
    fontFamily: Inter.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  /** Figma text style Caption/Medium: Inter Medium 12/16 */
  captionMedium: {
    fontFamily: Inter.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  /** Figma text style Heading/S: Inter Semi Bold 20/28 */
  headingS: {
    fontFamily: Inter.semiBold,
    fontSize: 20,
    lineHeight: 28,
  },
  /** Figma text style Heading/L: Inter Semi Bold 32/40 */
  headingL: {
    fontFamily: Inter.semiBold,
    fontSize: 32,
    lineHeight: 40,
  },
  /** Figma text style Heading/M: Inter Semi Bold 24/32 */
  headingM: {
    fontFamily: Inter.semiBold,
    fontSize: 24,
    lineHeight: 32,
  },
  /** Figma text style Body/Semi Bold: Inter Semi Bold 16/24 */
  bodySemiBold: {
    fontFamily: Inter.semiBold,
    fontSize: 16,
    lineHeight: 24,
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 500,
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 700,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 500,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 48,
    fontWeight: 600,
    lineHeight: 52,
  },
  subtitle: {
    fontFamily: Fonts.serif,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: 600,
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    color: '#6B5344',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
