import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon } from '@/components/icons';
import { monthCells, monthOf, shiftMonth, type DayCell, type YearMonth } from '@/lib/calendar';
import { blobPath, COOKIE } from '@/lib/shape';
import { addDays, startOfWeek } from '@/lib/streak/dates';
import type { BuildHabit, HabitEvent, Moment, Weekday } from '@/lib/streak';
import { M3Text, radius, useIsDots, usePalette } from '@/theme/m3';

const CELL = 40;
const COOKIE_PATH = blobPath(CELL, COOKIE.lobes, COOKIE.amplitude);

const toDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

interface Props {
  habit: BuildHabit;
  events: HabitEvent[];
  now: Moment;
  weekStartsOn: Weekday;
  month: YearMonth;
  onChangeMonth: (month: YearMonth) => void;
  onPressDay: (date: string) => void;
  /** Archived habits show their history without letting days change. */
  readOnly?: boolean;
}

/** A month of the chain: done days are cookies (plain circles in Dot matrix), today is ringed, recent empty days can be filled in. */
export function MonthCalendar({ habit, events, now, weekStartsOn, month, onChangeMonth, onPressDay, readOnly = false }: Props) {
  const c = usePalette();
  const weeks = monthCells(habit, events, now, weekStartsOn, month);
  const current = monthOf(now.localDate);
  const created = monthOf(habit.createdLocalDate);
  const canGoNext = month.year * 12 + month.month < current.year * 12 + current.month;
  const canGoBack = month.year * 12 + month.month > created.year * 12 + created.month;
  const title = toDate(`${month.year}-${String(month.month).padStart(2, '0')}-01`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const firstDay = startOfWeek(now.localDate, weekStartsOn);
  const weekdays = Array.from({ length: 7 }, (_, i) => toDate(addDays(firstDay, i)).toLocaleDateString(undefined, { weekday: 'narrow' }));

  return (
    <View style={[styles.card, { backgroundColor: c.surfaceContainer }]}>
      <View style={styles.header}>
        <M3Text variant="titleMedium" color={c.onSurface} style={styles.flex} accessibilityRole="header">
          {title}
        </M3Text>
        <MonthButton icon="chevronLeft" label="Previous month" disabled={!canGoBack} onPress={() => onChangeMonth(shiftMonth(month, -1))} />
        <MonthButton icon="chevronRight" label="Next month" disabled={!canGoNext} onPress={() => onChangeMonth(shiftMonth(month, 1))} />
      </View>

      <View style={styles.week}>
        {weekdays.map((d, i) => (
          <M3Text key={i} variant="labelMedium" color={c.onSurfaceVariant} style={styles.weekday}>
            {d}
          </M3Text>
        ))}
      </View>

      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((cell, i) => (cell ? <Day key={cell.date} cell={cell} readOnly={readOnly} onPress={onPressDay} /> : <View key={i} style={styles.slot} />))}
        </View>
      ))}
    </View>
  );
}

function Day({ cell, readOnly, onPress }: { cell: DayCell; readOnly: boolean; onPress: (date: string) => void }) {
  const c = usePalette();
  const dots = useIsDots();
  const today = dots ? c.tertiary : c.primary;
  const faded = cell.beforeStart || cell.isFuture;
  const color = cell.done ? c.onPrimary : cell.isToday && !dots ? c.primary : faded ? c.onSurfaceVariant : c.onSurface;
  const state = cell.done ? 'done' : cell.isFuture ? 'upcoming' : cell.beforeStart ? 'before you started' : 'not done';
  const tappable = !readOnly && (cell.canCheckIn || cell.canUncheck);
  const hint = !tappable ? '' : cell.done ? '. Tap to remove the check-in' : '. Tap to check in';
  const label = toDate(cell.date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Pressable
      disabled={!tappable}
      onPress={() => onPress(cell.date)}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${state}${hint}`}
      accessibilityState={{ disabled: !tappable, checked: cell.done }}
      style={styles.slot}>
      <View style={styles.day}>
        <Svg width={CELL} height={CELL} style={StyleSheet.absoluteFill}>
          {cell.done && dots ? (
            <Circle cx={CELL / 2} cy={CELL / 2} r={CELL / 2 - 2} fill={c.primary} />
          ) : cell.done ? (
            <Path d={COOKIE_PATH} fill={c.primary} />
          ) : cell.isToday ? (
            <Circle cx={CELL / 2} cy={CELL / 2} r={CELL / 2 - 1} stroke={today} strokeWidth={2} fill="none" />
          ) : null}
        </Svg>
        <M3Text variant={cell.done || cell.isToday ? 'labelLarge' : 'bodyMedium'} color={color} style={[styles.number, faded && styles.faded]}>
          {cell.dayOfMonth}
        </M3Text>
      </View>
    </Pressable>
  );
}

function MonthButton({ icon, label, disabled, onPress }: { icon: 'chevronLeft' | 'chevronRight'; label: string; disabled: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      android_ripple={{ color: c.onSurface, borderless: true, radius: 20 }}
      style={[styles.monthButton, disabled && styles.faded]}>
      <Icon name={icon} color={c.onSurfaceVariant} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: 16, gap: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, marginBottom: 8 },
  flex: { flex: 1 },
  monthButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekday: { width: CELL + 4, textAlign: 'center' },
  slot: { width: CELL + 4, height: CELL + 4, alignItems: 'center', justifyContent: 'center' },
  day: { width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' },
  number: { fontVariant: ['tabular-nums'] },
  faded: { opacity: 0.38 },
});
