import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ICON_PATHS } from '@/components/icons';
import { blobPath, COOKIE } from '@/lib/shape';
import { usePalette } from '@/theme/m3';

const AnimatedPath = Animated.createAnimatedComponent(Path);
// One spring for the morph: a little give, settles fast. Expressive, not bouncy.
const MORPH = { damping: 15, stiffness: 170, mass: 1 } as const;

/**
 * The check-in button. A tonal circle that morphs into the filled cookie shape once
 * today is done. The shape turns a little as it morphs; the check mark stays upright.
 */
export function CheckButton({
  done,
  label,
  onPress,
  size = 64,
}: {
  done: boolean;
  label: string;
  onPress: () => void;
  size?: number;
}) {
  const icon = Math.round(size * 0.44);
  const c = usePalette();
  const progress = useSharedValue(done ? 1 : 0);
  const pressed = useSharedValue(1);

  useEffect(() => {
    progress.set(withSpring(done ? 1 : 0, MORPH));
  }, [done, progress]);

  const from = c.secondaryContainer;
  const to = c.primary;
  const shapeProps = useAnimatedProps(() => {
    const p = progress.get();
    return {
      d: blobPath(size, COOKIE.lobes, COOKIE.amplitude * Math.max(0, p), 90),
      fill: interpolateColor(Math.min(1, Math.max(0, p)), [0, 1], [from, to]),
    };
  });
  const iconProps = useAnimatedProps(() => ({
    fill: interpolateColor(Math.min(1, Math.max(0, progress.get())), [0, 1], [c.onSecondaryContainer, c.onPrimary]),
  }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.get() * 40}deg` }] }));
  const press = useAnimatedStyle(() => ({ transform: [{ scale: pressed.get() }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => pressed.set(withTiming(0.92, { duration: 120 }))}
      onPressOut={() => pressed.set(withSpring(1, MORPH))}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ checked: done }}
      hitSlop={8}>
      <Animated.View style={[{ width: size, height: size }, press]}>
        <Animated.View style={[StyleSheet.absoluteFill, turn]}>
          <Svg width={size} height={size}>
            <AnimatedPath animatedProps={shapeProps} />
          </Svg>
        </Animated.View>
        <View style={styles.icon} pointerEvents="none">
          <Svg width={icon} height={icon} viewBox="0 0 24 24">
            <AnimatedPath d={ICON_PATHS.check} animatedProps={iconProps} />
          </Svg>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});
