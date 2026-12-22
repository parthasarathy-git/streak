import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ICON_PATHS } from '@/components/icons';
import { blobPath, COOKIE } from '@/lib/shape';

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** One spring for every shape morph: a little give, settles fast. Expressive, not bouncy. */
export const MORPH_SPRING = { damping: 15, stiffness: 170, mass: 1 } as const;

const clamp01 = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

/**
 * The signature shape: a circle in `from` colour that morphs into the cookie in `to` colour
 * when `done`, turning slightly. An optional check mark stays upright on top.
 */
export function MorphingCookie({
  done,
  size,
  from,
  to,
  check,
}: {
  done: boolean;
  size: number;
  from: string;
  to: string;
  check?: { from: string; to: string };
}) {
  const progress = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    progress.set(withSpring(done ? 1 : 0, MORPH_SPRING));
  }, [done, progress]);

  const shapeProps = useAnimatedProps(() => {
    const p = progress.get();
    return {
      d: blobPath(size, COOKIE.lobes, COOKIE.amplitude * Math.max(0, p), 90),
      fill: interpolateColor(clamp01(p), [0, 1], [from, to]),
    };
  });
  const checkFrom = check?.from ?? from;
  const checkTo = check?.to ?? to;
  const iconProps = useAnimatedProps(() => ({
    fill: interpolateColor(clamp01(progress.get()), [0, 1], [checkFrom, checkTo]),
  }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.get() * 40}deg` }] }));
  const icon = Math.round(size * 0.44);

  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, turn]}>
        <Svg width={size} height={size}>
          <AnimatedPath animatedProps={shapeProps} />
        </Svg>
      </Animated.View>
      {check && (
        <View style={styles.icon}>
          <Svg width={icon} height={icon} viewBox="0 0 24 24">
            <AnimatedPath d={ICON_PATHS.check} animatedProps={iconProps} />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});
