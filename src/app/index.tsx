import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FAB_SIZE, FabMenu } from '@/components/fab-menu';
import { GroupedList } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import { BuildRow, QuitRow } from '@/components/habit-rows';
import { TodayHero } from '@/components/today-hero';
import { UpdateBanner } from '@/components/update-banner';
import { dayName, useHabitActions } from '@/hooks/use-habit-actions';
import { useHabitsWithStats } from '@/hooks/use-habits-with-stats';
import { M3Text, usePalette } from '@/theme/m3';

const BAR_HEIGHT = 64;
/** Scroll distance over which the large title hands over to the compact top bar. */
const COLLAPSE = [56, 96];

export default function HabitsScreen() {
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { items, archivedCount, now, reload } = useHabitsWithStats();
  const fabBottom = insets.bottom + 16;
  const { toggleDay, slip, overlay } = useHabitActions({ reload, snackbarBottom: fabBottom + FAB_SIZE + 8 });

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrollY.set(e.contentOffset.y));
  const bigTitle = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), COLLAPSE, [1, 0], 'clamp') }));
  const compactBar = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), COLLAPSE, [0, 1], 'clamp') }));

  const open = (id: string) => router.push({ pathname: '/habit/[id]', params: { id } });
  const build = items?.filter((i) => i.kind === 'build') ?? [];
  const quit = items?.filter((i) => i.kind === 'quit') ?? [];

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: fabBottom + FAB_SIZE + 32 }]}>
        <Animated.View style={[styles.titleBlock, bigTitle]}>
          <M3Text variant="displaySmall" color={c.onSurface} accessibilityRole="header">
            Today
          </M3Text>
          <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
            {dayName(now.localDate)}
          </M3Text>
        </Animated.View>

        <UpdateBanner />

        {items && items.length === 0 && (
          <View style={styles.empty}>
            <M3Text variant="titleLarge" color={c.onSurface}>
              Start a chain
            </M3Text>
            <M3Text variant="bodyMedium" color={c.onSurfaceVariant} style={styles.center}>
              Add something to build, like reading, or something to quit, like sugar.
            </M3Text>
          </View>
        )}

        {items && <TodayHero items={items} />}

        {build.length > 0 && (
          <GroupedList title="Build">
            {build.map((item) =>
              item.kind === 'build' ? (
                <BuildRow
                  key={item.habit.id}
                  item={item}
                  onCheckIn={() => toggleDay(item.habit, item.events, now.localDate)}
                  onOpen={() => open(item.habit.id)}
                />
              ) : null,
            )}
          </GroupedList>
        )}

        {quit.length > 0 && (
          <GroupedList title="Quit">
            {quit.map((item) => (item.kind === 'quit' ? (
                <QuitRow
                  key={item.habit.id}
                  item={item}
                  onOpen={() => open(item.habit.id)}
                  onSlip={() => slip(item.habit, item.stats.currentMs)}
                />
              ) : null))}
          </GroupedList>
        )}

        {archivedCount > 0 && (
          <Pressable
            onPress={() => router.push('/archived')}
            accessibilityRole="link"
            accessibilityLabel={`Archived habits, ${archivedCount}`}
            style={({ pressed }) => [styles.archivedLink, pressed && { backgroundColor: c.surfaceContainerHigh }]}>
            <M3Text variant="labelLarge" color={c.onSurfaceVariant}>
              {`Archived · ${archivedCount}`}
            </M3Text>
            <Icon name="chevronRight" size={18} color={c.onSurfaceVariant} />
          </Pressable>
        )}
      </Animated.ScrollView>

      {/* Compact top app bar: fades in as the large title scrolls away. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.bar, { paddingTop: insets.top, height: insets.top + BAR_HEIGHT, backgroundColor: c.surfaceContainer }, compactBar]}>
        <M3Text variant="titleLarge" color={c.onSurface}>
          Today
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

      <FabMenu
        label="New habit"
        bottom={fabBottom}
        items={[
          { key: 'quit', label: "I'm quitting…", icon: 'remove', onPress: () => router.push({ pathname: '/new-habit', params: { type: 'quit' } }) },
          { key: 'build', label: 'I will…', icon: 'add', onPress: () => router.push({ pathname: '/new-habit', params: { type: 'build' } }) },
        ]}
      />

      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 24, flexGrow: 1 },
  titleBlock: { paddingHorizontal: 8, gap: 4 },
  settings: { position: 'absolute', right: 8, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 32 },
  center: { textAlign: 'center' },
  archivedLink: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 48,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 24,
  },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 24, justifyContent: 'center' },
});
