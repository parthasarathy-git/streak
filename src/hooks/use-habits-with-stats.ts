import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { useNow, useWeekStart } from '@/hooks/use-now';
import { onDataChanged } from '@/lib/data-changes';
import { getHabit, listArchivedHabits, listEvents, listHabits, type StoredBuildHabit, type StoredHabit, type StoredQuitHabit } from '@/lib/db';
import { buildStats, quitStats, type BuildStats, type HabitEvent, type Moment, type QuitStats, type Weekday } from '@/lib/streak';
import { requestSync } from '@/lib/sync';

export type HabitWithStats =
  | { kind: 'build'; habit: StoredBuildHabit; events: HabitEvent[]; stats: BuildStats }
  | { kind: 'quit'; habit: StoredQuitHabit; events: HabitEvent[]; stats: QuitStats };

type Loaded = { habit: StoredHabit; events: HabitEvent[] };

function withStats({ habit, events }: Loaded, now: Moment, weekStartsOn: Weekday): HabitWithStats {
  return habit.type === 'build'
    ? { kind: 'build', habit, events, stats: buildStats(habit, events, now, { weekStartsOn }) }
    : { kind: 'quit', habit, events, stats: quitStats(habit, events, now) };
}

/**
 * All active habits with their current stats. Data reloads whenever the screen gains focus
 * (e.g. coming back from another screen) and when `reload` is called after a change.
 * Stats are recomputed from the clock, so streaks roll over at midnight without a reload.
 */
export function useHabitsWithStats() {
  const db = useSQLiteContext();
  const weekStartsOn = useWeekStart();
  const [now, refreshNow] = useNow();
  const [loaded, setLoaded] = useState<Loaded[] | null>(null);
  const [archivedCount, setArchivedCount] = useState(0);

  const reload = useCallback(async () => {
    const habits = await listHabits(db);
    setLoaded(await Promise.all(habits.map(async (habit) => ({ habit, events: await listEvents(db, habit.id) }))));
    setArchivedCount((await listArchivedHabits(db)).length);
    refreshNow();
    // Any change that reloads habits may change which reminders are needed.
    requestSync(db);
  }, [db, refreshNow]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  // A tick on a home screen widget.
  useEffect(() => onDataChanged(reload), [reload]);

  const items = loaded?.map((l) => withStats(l, now, weekStartsOn)) ?? null;
  return { items, archivedCount, now, weekStartsOn, reload };
}

/** Archived habits with their stats, most recently archived first. */
export function useArchivedHabits() {
  const db = useSQLiteContext();
  const weekStartsOn = useWeekStart();
  const [now, refreshNow] = useNow();
  const [loaded, setLoaded] = useState<Loaded[] | null>(null);

  const reload = useCallback(async () => {
    const habits = await listArchivedHabits(db);
    setLoaded(await Promise.all(habits.map(async (habit) => ({ habit, events: await listEvents(db, habit.id) }))));
    refreshNow();
    // Any change that reloads habits may change which reminders are needed.
    requestSync(db);
  }, [db, refreshNow]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const items = loaded?.map((l) => withStats(l, now, weekStartsOn)) ?? null;
  return { items };
}

/** One habit with its stats, for the detail screen. `item` is undefined while loading, null if it's gone. */
export function useHabitWithStats(id: string) {
  const db = useSQLiteContext();
  const weekStartsOn = useWeekStart();
  const [now, refreshNow] = useNow();
  const [loaded, setLoaded] = useState<Loaded | null | undefined>(undefined);

  const reload = useCallback(async () => {
    const habit = await getHabit(db, id);
    setLoaded(habit ? { habit, events: await listEvents(db, id) } : null);
    refreshNow();
    requestSync(db);
  }, [db, id, refreshNow]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  // A tick on a home screen widget.
  useEffect(() => onDataChanged(reload), [reload]);

  const item = loaded === undefined ? undefined : loaded === null ? null : withStats(loaded, now, weekStartsOn);
  return { item, now, weekStartsOn, reload };
}
