import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useIconPath } from '@/components/icons';
import { blobPath, COOKIE } from '@/lib/shape';
import { useIsDots } from '@/theme/m3';
import { motion } from '@/theme/motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** Points on the outline. A multiple of 9 (8 per lobe): smooth at these sizes, cheap per frame. */
const POINTS = 72;

const clamp01 = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

/**
 * The signature shape: a circle in `from` colour that morphs into the cookie in `to` colour
 * when `done`, turning slightly. An optional check mark stays upright on top.
 * In the Dot matrix style it stays a plain circle and only the colour changes.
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
  const amplitude = useIsDots() ? 0 : COOKIE.amplitude;
  const checkPath = useIconPath('check');
  // Shape and colour move on separate springs: the shape may settle a little, colour never overshoots.
  const shape = useSharedValue(done ? 1 : 0);
  const tint = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    shape.set(withSpring(done ? 1 : 0, motion.spatial));
    tint.set(withSpring(done ? 1 : 0, motion.effects));
  }, [done, shape, tint]);

  const shapeProps = useAnimatedProps(() => ({
    d: blobPath(size, COOKIE.lobes, amplitude * Math.max(0, shape.get()), POINTS),
    fill: interpolateColor(clamp01(tint.get()), [0, 1], [from, to]),
  }));
  const checkFrom = check?.from ?? from;
  const checkTo = check?.to ?? to;
  const iconProps = useAnimatedProps(() => ({
    fill: interpolateColor(clamp01(tint.get()), [0, 1], [checkFrom, checkTo]),
  }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${shape.get() * 40}deg` }] }));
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
            <AnimatedPath d={checkPath} animatedProps={iconProps} />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});
