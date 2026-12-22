import { useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { MorphingCookie } from '@/components/morphing-cookie';
import { motion } from '@/theme/motion';
import { usePalette } from '@/theme/m3';

/**
 * The check-in button: a tonal circle that morphs into the filled cookie once today is done.
 *
 * It flips the moment it's tapped rather than waiting for the save and reload, so the morph
 * starts on the same frame as the touch. Once `onPress` settles, the saved `done` takes over
 * again (and wins if the save failed).
 */
export function CheckButton({
  done,
  label,
  onPress,
  size = 64,
}: {
  done: boolean;
  label: string;
  onPress: () => void | Promise<void>;
  size?: number;
}) {
  const c = usePalette();
  const [guess, setGuess] = useState<boolean | null>(null);
  const shown = guess ?? done;

  const pressed = useSharedValue(1);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: pressed.get() }] }));

  const handlePress = async () => {
    setGuess(!shown);
    try {
      await onPress();
    } finally {
      setGuess(null);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => pressed.set(withTiming(0.92, { duration: 90 }))}
      onPressOut={() => pressed.set(withSpring(1, motion.press))}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ checked: shown }}
      hitSlop={8}>
      <Animated.View style={press}>
        <MorphingCookie
          done={shown}
          size={size}
          from={c.secondaryContainer}
          to={c.primary}
          check={{ from: c.onSecondaryContainer, to: c.onPrimary }}
        />
      </Animated.View>
    </Pressable>
  );
}
