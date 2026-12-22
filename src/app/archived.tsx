import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GroupedList, ListRow } from '@/components/grouped-list';
import { plural } from '@/components/habit-rows';
import { useArchivedHabits, type HabitWithStats } from '@/hooks/use-habits-with-stats';
import { formatElapsed } from '@/lib/format';
import { M3Text, usePalette } from '@/theme/m3';

/** Habits taken off Today. History is kept; open one to look back or restore it. */
export default function ArchivedScreen() {
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { items } = useArchivedHabits();

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {items && items.length === 0 && (
          <View style={styles.empty}>
            <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
              Nothing archived
            </M3Text>
          </View>
        )}

        {items && items.length > 0 && (
          <GroupedList>
            {items.map((item) => (
              <ListRow
                key={item.habit.id}
                title={item.habit.name}
                supporting={summary(item)}
                trailing={
                  <M3Text variant="labelMedium" color={c.onSurfaceVariant}>
                    {archivedOn(item.habit.archivedUtc)}
                  </M3Text>
                }
                onPress={() => router.push({ pathname: '/habit/[id]', params: { id: item.habit.id } })}
              />
            ))}
          </GroupedList>
        )}
      </ScrollView>
    </View>
  );
}

function summary(item: HabitWithStats): string {
  if (item.kind === 'build') {
    const { best, unit, totalDays } = item.stats;
    return `Best ${best} ${plural(best, unit)} · ${totalDays} ${plural(totalDays, 'day')} in total`;
  }
  return `Quit · best ${formatElapsed(item.stats.bestMs)}`;
}

function archivedOn(utc: number | null): string {
  if (utc === null) return '';
  return new Date(utc).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
