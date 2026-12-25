import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FAB_SIZE } from '@/components/fab-menu';
import { Icon } from '@/components/icons';
import { M3Text, usePalette } from '@/theme/m3';

const BAR_HEIGHT = 64;
/** Scroll distance over which the large title hands over to the compact top bar. */
const COLLAPSE = [56, 96];

/** The FAB's distance from the bottom of the screen. The tab bar below already clears Android's navigation area. */
export const FAB_BOTTOM = 16;
/** Where snackbars sit: just above the FAB. */
export const SNACKBAR_BOTTOM = FAB_BOTTOM + FAB_SIZE + 8;

/**
 * The frame shared by the screens in the bottom bar: a large title that collapses into a compact
 * top bar on scroll, and the settings button. `floating` is drawn above everything (FAB, dialogs).
 */
export function TabScreen({ title, subtitle, children, floating }: { title: string; subtitle: string; children: ReactNode; floating: ReactNode }) {
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrollY.set(e.contentOffset.y));
  const bigTitle = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), COLLAPSE, [1, 0], 'clamp') }));
  const compactBar = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), COLLAPSE, [0, 1], 'clamp') }));

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 32 }]}>
        <Animated.View style={[styles.titleBlock, bigTitle]}>
          <M3Text variant="displaySmall" color={c.onSurface} accessibilityRole="header">
            {title}
          </M3Text>
          <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
            {subtitle}
          </M3Text>
        </Animated.View>
        {children}
      </Animated.ScrollView>

      {/* Compact top app bar: fades in as the large title scrolls away. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.bar, { paddingTop: insets.top, height: insets.top + BAR_HEIGHT, backgroundColor: c.surfaceContainer }, compactBar]}>
        <M3Text variant="titleLarge" color={c.onSurface}>
          {title}
        </M3Text>
      </Animated.View>

      {/* Above both title bars, so it stays put while they cross-fade. */}
      <Pressable
        onPress={() => router.push('/settings')}
        accessibilityRole="button"
        accessibilityLabel="Settings"
        android_ripple={{ color: c.onSurface, borderless: true, radius: 24 }}
        style={[styles.settings, { top: insets.top + 8 }]}>
        <Icon name="settings" color={c.onSurfaceVariant} />
      </Pressable>

      {floating}
    </View>
  );
}

/** What a tab shows when there's nothing in it yet. */
export function EmptyState({ title, hint }: { title: string; hint: string }) {
  const c = usePalette();
  return (
    <View style={styles.empty}>
      <M3Text variant="titleLarge" color={c.onSurface}>
        {title}
      </M3Text>
      <M3Text variant="bodyMedium" color={c.onSurfaceVariant} style={styles.center}>
        {hint}
      </M3Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 24, flexGrow: 1, paddingBottom: FAB_BOTTOM + FAB_SIZE + 32 },
  titleBlock: { paddingHorizontal: 8, gap: 4 },
  settings: { position: 'absolute', right: 8, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 24, justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 32 },
  center: { textAlign: 'center' },
});
