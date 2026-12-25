import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { FabMenu } from '@/components/fab-menu';
import { GroupedList } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import { BuildRow, QuitRow } from '@/components/habit-rows';
import { EmptyState, FAB_BOTTOM, SNACKBAR_BOTTOM, TabScreen } from '@/components/tab-screen';
import { TodayHero } from '@/components/today-hero';
import { UpdateBanner } from '@/components/update-banner';
import { dayName, useHabitActions } from '@/hooks/use-habit-actions';
import { useHabitsWithStats } from '@/hooks/use-habits-with-stats';
import { M3Text, usePalette } from '@/theme/m3';

export default function HabitsScreen() {
  const router = useRouter();
  const c = usePalette();
  const { items, archivedCount, now, reload } = useHabitsWithStats();
  const { toggleDay, slip, overlay } = useHabitActions({ reload, snackbarBottom: SNACKBAR_BOTTOM });

  const open = (id: string) => router.push({ pathname: '/habit/[id]', params: { id } });
  const build = items?.filter((i) => i.kind === 'build') ?? [];
  const quit = items?.filter((i) => i.kind === 'quit') ?? [];

  return (
    <TabScreen
      title="Today"
      subtitle={dayName(now.localDate)}
      floating={
        <>
          <FabMenu
            label="New habit"
            bottom={FAB_BOTTOM}
            items={[
              { key: 'quit', label: "I'm quitting…", icon: 'remove', onPress: () => router.push({ pathname: '/new-habit', params: { type: 'quit' } }) },
              { key: 'build', label: 'I will…', icon: 'add', onPress: () => router.push({ pathname: '/new-habit', params: { type: 'build' } }) },
            ]}
          />
          {overlay}
        </>
      }>
      <UpdateBanner />

      {items && items.length === 0 && (
        <EmptyState title="Start a chain" hint="Add something to build, like reading, or something to quit, like sugar." />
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
    </TabScreen>
  );
}

const styles = StyleSheet.create({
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
});
