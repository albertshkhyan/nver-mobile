import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SkeletonProps = {
  width?: DimensionValue;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** One grey block of the standard loading state (T-01-08). Figma: the "Skeleton" layers of frame 5:4. */
export function Skeleton({ width = '100%', height, radius = Radius.small, style }: SkeletonProps) {
  const theme = useTheme();

  return (
    <View
      style={[{ width, height, borderRadius: radius, backgroundColor: theme.skeleton }, style]}
    />
  );
}
