import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { HabitWithStats } from '@/hooks/use-habits-with-stats';
import { useTheme } from '@/hooks/use-theme';
import { formatCount, formatElapsed, targetLabel } from '@/lib/format';

export function HabitCard({ item }: { item: HabitWithStats }) {
  const theme = useTheme();
  const { habit } = item;

  let big: string;
  let detail: string;
  let badge: string | null = null;

  if (item.kind === 'quit') {
    const s = item.stats;
    big = formatElapsed(s.currentMs);
    detail = `Best ${formatElapsed(s.bestMs)} · ${formatCount(s.totalDays, 'day')} clean in total`;
  } else {
    const s = item.stats;
    const target = item.habit.target;
    big = formatCount(s.current, s.unit);
    detail = `Best ${formatCount(s.best, s.unit)} · ${formatCount(s.totalDays, 'day')} in total`;
    if (target.kind === 'weekly') {
      badge = `${s.thisWeekCount ?? 0}/${target.timesPerWeek} this week`;
    } else if (s.doneToday) {
      badge = 'Done today';
    }
  }

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="smallBold" style={styles.name} numberOfLines={1}>
          {habit.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {targetLabel(habit)}
        </ThemedText>
      </View>
      <ThemedText style={[styles.big, { color: theme.accent }]}>{big}</ThemedText>
      <View style={styles.footer}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.detail}>
          {detail}
        </ThemedText>
        {badge && (
          <ThemedText type="smallBold" style={{ color: theme.accent }}>
            {badge}
          </ThemedText>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  name: { flex: 1, fontSize: 16 },
  big: { fontSize: 34, lineHeight: 40, fontWeight: 700, fontVariant: ['tabular-nums'] },
  footer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  detail: { flex: 1 },
});
