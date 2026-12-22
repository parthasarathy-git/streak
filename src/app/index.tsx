import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GroupedList } from '@/components/grouped-list';
import { BuildRow, QuitRow } from '@/components/habit-rows';
import { Icon } from '@/components/icons';
import { TodayHero } from '@/components/today-hero';
import { dayName, useHabitActions } from '@/hooks/use-habit-actions';
import { useHabitsWithStats } from '@/hooks/use-habits-with-stats';
import { M3Text, radius, usePalette } from '@/theme/m3';

const FAB_HEIGHT = 56;
const BAR_HEIGHT = 64;
/** Scroll distance over which the large title hands over to the compact top bar. */
const COLLAPSE = [56, 96];

export default function HabitsScreen() {
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { items, now, reload } = useHabitsWithStats();
  const fabBottom = insets.bottom + 16;
  const { checkIn, overlay } = useHabitActions({ reload, snackbarBottom: fabBottom + FAB_HEIGHT + 8 });

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrollY.set(e.contentOffset.y));
  const bigTitle = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), COLLAPSE, [1, 0], 'clamp') }));
  const compactBar = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), COLLAPSE, [0, 1], 'clamp') }));

  const fabScale = useSharedValue(1);
  const fabStyle = useAnimatedStyle(() => ({ transform: [{ scale: fabScale.get() }] }));

  const open = (id: string) => router.push({ pathname: '/habit/[id]', params: { id } });
  const build = items?.filter((i) => i.kind === 'build') ?? [];
  const quit = items?.filter((i) => i.kind === 'quit') ?? [];

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: fabBottom + FAB_HEIGHT + 32 }]}>
        <Animated.View style={[styles.titleBlock, bigTitle]}>
          <M3Text variant="displaySmall" color={c.onSurface} accessibilityRole="header">
            Today
          </M3Text>
          <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
            {dayName(now.localDate)}
          </M3Text>
        </Animated.View>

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
                  onCheckIn={() => checkIn(item.habit, item.events, now.localDate)}
                  onOpen={() => open(item.habit.id)}
                />
              ) : null,
            )}
          </GroupedList>
        )}

        {quit.length > 0 && (
          <GroupedList title="Quit">
            {quit.map((item) => (item.kind === 'quit' ? <QuitRow key={item.habit.id} item={item} onOpen={() => open(item.habit.id)} /> : null))}
          </GroupedList>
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

      <Animated.View style={[styles.fabWrap, { bottom: fabBottom }, fabStyle]}>
        <Pressable
          onPress={() => router.push('/new-habit')}
          onPressIn={() => fabScale.set(withTiming(0.96, { duration: 120 }))}
          onPressOut={() => fabScale.set(withSpring(1, { damping: 15, stiffness: 170 }))}
          accessibilityRole="button"
          android_ripple={{ color: c.onPrimaryContainer, foreground: true }}
          style={[styles.fab, { backgroundColor: c.primaryContainer }]}>
          <Icon name="add" color={c.onPrimaryContainer} />
          <M3Text variant="labelLarge" color={c.onPrimaryContainer} style={styles.fabLabel}>
            New habit
          </M3Text>
        </Pressable>
      </Animated.View>

      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 24, flexGrow: 1 },
  titleBlock: { paddingHorizontal: 8, gap: 4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 32 },
  center: { textAlign: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 24, justifyContent: 'center' },
  fabWrap: { position: 'absolute', right: 16 },
  fab: {
    height: FAB_HEIGHT,
    borderRadius: radius.lg,
    paddingLeft: 16,
    paddingRight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    elevation: 3,
  },
  fabLabel: { fontSize: 16 },
});
