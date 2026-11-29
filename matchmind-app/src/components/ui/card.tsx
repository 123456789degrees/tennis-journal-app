import { useState } from 'react';
import { Animated, Platform, StyleSheet, View, type ViewProps } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface CardProps extends ViewProps {
  tint?: 'default' | 'accent';
  // When true, the card lifts and enlarges slightly on hover (web), with a
  // deeper shadow and a primary-colored border.
  interactive?: boolean;
}

export function Card({ style, tint = 'default', interactive = false, children, ...rest }: CardProps) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));

  const backgroundColor = tint === 'accent' ? theme.backgroundSelected : theme.backgroundElement;

  if (!interactive) {
    return (
      <View style={[styles.base, { backgroundColor, borderColor: theme.border }, style]} {...rest}>
        {children}
      </View>
    );
  }

  function setHover(on: boolean) {
    setHovered(on);
    Animated.spring(progress, {
      toValue: on ? 1 : 0,
      useNativeDriver: true,
      speed: 18,
      bounciness: 7,
    }).start();
  }

  // One single view carries both the caller's style and the animation, so
  // the caller's flex sizing, colors and padding all land on the box that
  // actually moves.
  //
  // Native pointerenter/pointerleave rather than a Pressable's hover:
  // react-native-web's Pressable "contains" hover, so moving onto anything
  // pressable INSIDE the card (e.g. a zoomable screenshot) would count as
  // leaving the card. pointerleave only fires on truly leaving it.
  const hoverProps =
    Platform.OS === 'web'
      ? { onPointerEnter: () => setHover(true), onPointerLeave: () => setHover(false) }
      : {};

  return (
    <Animated.View
      style={[
        styles.base,
        { backgroundColor, borderColor: theme.border },
        style,
        hovered && { borderColor: theme.primary },
        Platform.OS === 'web' && (hovered ? styles.hoverShadowWeb : styles.restShadowWeb),
        {
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02] }) },
          ],
        },
      ]}
      {...hoverProps}
      {...rest}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.large,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.one,
    ...Platform.select({
      web: { boxShadow: '0 2px 10px rgba(14, 59, 46, 0.08)' },
      default: {
        shadowColor: '#0E3B2E',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 2,
      },
    }),
  },
  restShadowWeb: {
    boxShadow: '0 2px 10px rgba(14, 59, 46, 0.08)',
    transitionProperty: 'box-shadow, border-color',
    transitionDuration: '200ms',
  } as object,
  hoverShadowWeb: {
    boxShadow: '0 18px 36px rgba(14, 59, 46, 0.20)',
    transitionProperty: 'box-shadow, border-color',
    transitionDuration: '200ms',
  } as object,
});
