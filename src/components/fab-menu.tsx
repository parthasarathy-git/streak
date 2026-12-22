import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/icons';
import { MORPH_SPRING } from '@/components/morphing-cookie';
import { M3Text, usePalette } from '@/theme/m3';

export const FAB_SIZE = 56;
const STAGGER_MS = 50;

export interface FabMenuItem {
  key: string;
  label: string;
  icon: IconName;
  onPress: () => void;
}

/**
 * Material 3 Expressive FAB menu. Closed: a rounded-square FAB with +. Open: the FAB morphs
 * into a circle with ×, and the items rise above it one after another.
 */
export function FabMenu({ label, items, bottom }: { label: string; items: FabMenuItem[]; bottom: number }) {
  const c = usePalette();
  const [open, setOpen] = useState(false);
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(withSpring(open ? 1 : 0, MORPH_SPRING));
    if (!open) return;
    // Android's back button closes the menu instead of leaving the screen.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open, progress]);

  const toggle = () => {
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key);
    setOpen((o) => !o);
  };

  const fabStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.get()));
    return {
      borderRadius: interpolate(p, [0, 1], [16, FAB_SIZE / 2]),
      backgroundColor: interpolateColor(p, [0, 1], [c.primaryContainer, c.primary]),
    };
  });
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.get() * 135}deg` }] }));
  const closedIcon = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, progress.get())) }));
  const openIcon = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.get())) }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.get())) }));

  return (
    <>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim.slice(0, 7) + '33' }, scrimStyle]}
        pointerEvents={open ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="Close menu" />
      </Animated.View>

      <View style={[styles.stack, { bottom }]} pointerEvents="box-none">
        <View style={styles.items} pointerEvents={open ? 'box-none' : 'none'}>
          {items.map((item, i) => (
            <MenuItem
              key={item.key}
              item={item}
              open={open}
              // The item nearest the FAB comes first.
              delay={(items.length - 1 - i) * STAGGER_MS}
              onPress={() => {
                setOpen(false);
                item.onPress();
              }}
            />
          ))}
        </View>

        <Animated.View style={[styles.fab, fabStyle]}>
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={open ? 'Close' : label}
            accessibilityState={{ expanded: open }}
            android_ripple={{ color: c.onPrimary, foreground: true }}
            style={styles.fabPress}>
            <Animated.View style={iconStyle}>
              <Animated.View style={closedIcon}>
                <Icon name="add" color={c.onPrimaryContainer} />
              </Animated.View>
              <Animated.View style={[StyleSheet.absoluteFill, openIcon]}>
                <Icon name="add" color={c.onPrimary} />
              </Animated.View>
            </Animated.View>
          </Pressable>
        </Animated.View>
      </View>
    </>
  );
}

function MenuItem({ item, open, delay, onPress }: { item: FabMenuItem; open: boolean; delay: number; onPress: () => void }) {
  const c = usePalette();
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(open ? withDelay(delay, withSpring(1, MORPH_SPRING)) : withTiming(0, { duration: 120 }));
  }, [open, delay, shown]);
  const style = useRise(shown);

  return (
    <Animated.View style={style}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={item.label}
        android_ripple={{ color: c.onPrimaryContainer, foreground: true }}
        style={[styles.item, { backgroundColor: c.primaryContainer }]}>
        <Icon name={item.icon} color={c.onPrimaryContainer} />
        <M3Text variant="titleMedium" color={c.onPrimaryContainer}>
          {item.label}
        </M3Text>
      </Pressable>
    </Animated.View>
  );
}

/** Fade in while rising 12dp, scaling up from the FAB's corner. */
function useRise(shown: SharedValue<number>) {
  return useAnimatedStyle(() => {
    const p = shown.get();
    return {
      opacity: Math.min(1, Math.max(0, p)),
      transform: [{ translateY: (1 - p) * 12 }, { scale: 0.9 + 0.1 * p }],
    };
  });
}

const styles = StyleSheet.create({
  stack: { position: 'absolute', right: 16, alignItems: 'flex-end', gap: 12 },
  items: { alignItems: 'flex-end', gap: 8 },
  item: {
    height: 56,
    borderRadius: 28,
    paddingLeft: 20,
    paddingRight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    elevation: 2,
  },
  fab: { width: FAB_SIZE, height: FAB_SIZE, overflow: 'hidden', elevation: 3 },
  fabPress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
