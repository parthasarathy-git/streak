import { toLocalDate } from '../streak/dates';
import type { HabitEvent, LocalDate, Moment } from '../streak/types';
import { validateCheckInDate, validateSlipTime } from '../streak/validate';
import type { Db } from './db';
import { getHabit } from './habits';
import type { LogResult } from './types';

interface EventRow {
  id: string;
  habit_id: string;
  kind: 'checkin' | 'slip';
  utc: number;
  local_date: string;
  tz_offset_min: number;
  backdated: 0 | 1;
}

const toEvent = (r: EventRow): HabitEvent => ({
  id: r.id,
  habitId: r.habit_id,
  kind: r.kind,
  utc: r.utc,
  localDate: r.local_date,
  tzOffsetMin: r.tz_offset_min,
  backdated: r.backdated === 1,
});

async function insertEvent(db: Db, e: Omit<HabitEvent, 'id'>, loggedUtc: number): Promise<HabitEvent> {
  const row = await db.getFirstAsync<EventRow>(
    `INSERT INTO events (habit_id, kind, utc, local_date, tz_offset_min, backdated, logged_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     RETURNING *`,
    [e.habitId, e.kind, e.utc, e.localDate, e.tzOffsetMin, e.backdated ? 1 : 0, loggedUtc],
  );
  return toEvent(row!);
}

/**
 * Check in to a build habit. `forDate` defaults to today; an earlier date is a backdated
 * check-in (up to 7 days), stored under that date with `utc` = when it was logged.
 */
export async function logCheckIn(db: Db, habitId: string, now: Moment, forDate: LocalDate = now.localDate): Promise<LogResult> {
  const habit = await getHabit(db, habitId);
  if (!habit) return { ok: false, reason: 'not-found' };
  if (habit.type !== 'build') return { ok: false, reason: 'wrong-type' };
  if (habit.archivedUtc !== null) return { ok: false, reason: 'archived' };

  const valid = validateCheckInDate(forDate, now, habit.createdLocalDate);
  if (!valid.ok) return valid;

  const event = await insertEvent(
    db,
    { habitId, kind: 'checkin', utc: now.utc, localDate: forDate, tzOffsetMin: now.tzOffsetMin, backdated: forDate !== now.localDate },
    now.utc,
  );
  return { ok: true, event };
}

/**
 * Log a slip on a quit habit. `atUtc` defaults to now; an earlier time (up to 7 days) is a
 * backdated slip. Its local date assumes the phone was in the same time zone as now.
 */
export async function logSlip(db: Db, habitId: string, now: Moment, atUtc: number = now.utc): Promise<LogResult> {
  const habit = await getHabit(db, habitId);
  if (!habit) return { ok: false, reason: 'not-found' };
  if (habit.type !== 'quit') return { ok: false, reason: 'wrong-type' };
  if (habit.archivedUtc !== null) return { ok: false, reason: 'archived' };

  const valid = validateSlipTime(atUtc, now, habit.startUtc);
  if (!valid.ok) return valid;

  const event = await insertEvent(
    db,
    {
      habitId,
      kind: 'slip',
      utc: atUtc,
      localDate: toLocalDate(atUtc, now.tzOffsetMin),
      tzOffsetMin: now.tzOffsetMin,
      backdated: atUtc < now.utc,
    },
    now.utc,
  );
  return { ok: true, event };
}

/** All events of a habit, oldest first. Feed these to buildStats / quitStats. */
export async function listEvents(db: Db, habitId: string): Promise<HabitEvent[]> {
  const rows = await db.getAllAsync<EventRow>('SELECT * FROM events WHERE habit_id = ? ORDER BY utc, rowid', [habitId]);
  return rows.map(toEvent);
}

/** Undo a mistaken entry (e.g. a check-in tapped by accident). */
export async function deleteEvent(db: Db, eventId: string): Promise<void> {
  await db.runAsync('DELETE FROM events WHERE id = ?', [eventId]);
}

/** Uncheck a day: removes every check-in of the habit on that date and returns them (for Undo). */
export async function removeCheckIns(db: Db, habitId: string, date: LocalDate): Promise<HabitEvent[]> {
  let removed: HabitEvent[] = [];
  await db.withTransactionAsync(async () => {
    const rows = await db.getAllAsync<EventRow>(
      "SELECT * FROM events WHERE habit_id = ? AND kind = 'checkin' AND local_date = ? ORDER BY utc, rowid",
      [habitId, date],
    );
    removed = rows.map(toEvent);
    await db.runAsync("DELETE FROM events WHERE habit_id = ? AND kind = 'checkin' AND local_date = ?", [habitId, date]);
  });
  return removed;
}

/**
 * Put removed check-ins back exactly as they were (same id, time, date and zone).
 * A check-in's `utc` is always the moment it was logged, so it doubles as `logged_utc`.
 */
export async function restoreEvents(db: Db, events: HabitEvent[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const e of events) {
      await db.runAsync(
        `INSERT INTO events (id, habit_id, kind, utc, local_date, tz_offset_min, backdated, logged_utc)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, e.habitId, e.kind, e.utc, e.localDate, e.tzOffsetMin, e.backdated ? 1 : 0, e.utc],
      );
    }
  });
}
