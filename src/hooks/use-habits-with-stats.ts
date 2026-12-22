import { useFocusEffect } from 'expo-router';
import { useCalendars } from 'expo-localization';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { listEvents, listHabits, type StoredBuildHabit, type StoredQuitHabit } from '@/lib/db';
import { weekStartFromLocale } from '@/lib/habit-form';
import { buildStats, captureMoment, quitStats, type BuildStats, type HabitEvent, type QuitStats } from '@/lib/streak';

export type HabitWithStats =
  | { kind: 'build'; habit: StoredBuildHabit; stats: BuildStats }
  | { kind: 'quit'; habit: StoredQuitHabit; stats: QuitStats };

type Loaded = { habit: StoredBuildHabit | StoredQuitHabit; events: HabitEvent[] };

/** How often to recompute stats while the screen is open (quit timers, midnight rollover). */
const TICK_MS = 30_000;

/**
 * Habits with their current stats. Data reloads whenever the screen gains focus (e.g. after
 * closing the "new habit" sheet). Stats are recomputed from the clock on a timer and whenever
 * the app returns to the foreground, so streaks roll over at midnight without a reload.
 */
export function useHabitsWithStats(): HabitWithStats[] | null {
  const db = useSQLiteContext();
  const [calendar] = useCalendars();
  const weekStartsOn = weekStartFromLocale(calendar.firstWeekday);
  const [loaded, setLoaded] = useState<Loaded[] | null>(null);
  const [now, setNow] = useState(captureMoment);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const habits = await listHabits(db);
        const withEvents = await Promise.all(habits.map(async (habit) => ({ habit, events: await listEvents(db, habit.id) })));
        if (!cancelled) {
          setLoaded(withEvents);
          setNow(captureMoment());
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [db]),
  );

  useEffect(() => {
    const tick = () => setNow(captureMoment());
    const timer = setInterval(tick, TICK_MS);
    // Android pauses JS timers while the app is in the background, so refresh on return.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && tick());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  if (!loaded) return null;
  return loaded.map(({ habit, events }) =>
    habit.type === 'build'
      ? { kind: 'build' as const, habit, stats: buildStats(habit, events, now, { weekStartsOn }) }
      : { kind: 'quit' as const, habit, stats: quitStats(habit, events, now) },
  );
}
