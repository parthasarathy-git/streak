import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HabitCard } from '@/components/habit-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useHabitsWithStats } from '@/hooks/use-habits-with-stats';
import { useTheme } from '@/hooks/use-theme';

export default function HabitsScreen() {
  const items = useHabitsWithStats();
  const router = useRouter();
  const theme = useTheme();
  // Android draws the app behind the system navigation bar; keep content clear of it.
  const insets = useSafeAreaInsets();
  const fabBottom = insets.bottom + Spacing.three;

  return (
    <ThemedView style={styles.container}>
      {items && (
        <FlatList
          data={items}
          keyExtractor={(item) => item.habit.id}
          renderItem={({ item }) => <HabitCard item={item} />}
          contentContainerStyle={[styles.list, { paddingBottom: fabBottom + 72 }]}
          ListEmptyComponent={
            <ThemedView style={styles.empty}>
              <ThemedText type="smallBold">No habits yet</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                Tap + to add something to build, like reading, or something to quit, like sugar.
              </ThemedText>
            </ThemedView>
          }
        />
      )}

      <Pressable
        onPress={() => router.push('/new-habit')}
        accessibilityRole="button"
        accessibilityLabel="Add habit"
        android_ripple={{ color: 'rgba(255,255,255,0.3)', borderless: false }}
        style={[styles.fab, { bottom: fabBottom, backgroundColor: theme.accent }]}>
        <ThemedText style={[styles.fabLabel, { color: theme.onAccent }]}>+</ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.three, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.four },
  center: { textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: Spacing.three,
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 4,
  },
  fabLabel: { fontSize: 28, lineHeight: 32, fontWeight: 500 },
});
