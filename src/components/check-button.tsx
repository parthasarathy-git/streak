import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { MORPH_SPRING, MorphingCookie } from '@/components/morphing-cookie';
import { usePalette } from '@/theme/m3';

/** The check-in button: a tonal circle that morphs into the filled cookie once today is done. */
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
  const c = usePalette();
  const pressed = useSharedValue(1);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: pressed.get() }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => pressed.set(withTiming(0.92, { duration: 120 }))}
      onPressOut={() => pressed.set(withSpring(1, MORPH_SPRING))}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ checked: done }}
      hitSlop={8}>
      <Animated.View style={press}>
        <MorphingCookie
          done={done}
          size={size}
          from={c.secondaryContainer}
          to={c.primary}
          check={{ from: c.onSecondaryContainer, to: c.onPrimary }}
        />
      </Animated.View>
    </Pressable>
  );
}
