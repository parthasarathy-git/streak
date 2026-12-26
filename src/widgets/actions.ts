import { completeTask, listEvents, logCheckIn, removeCheckIns, reopenTask, type Db } from '@/lib/db';
import type { Moment } from '@/lib/streak';

/** The click action a tick carries. Android hands it back, with its data, to the background handler. */
export const TICK = 'TICK';

/**
 * What a tap on a tick asks for. It names the state wanted instead of "flip it", so tapping twice
 * before the widget has redrawn can't undo the first tap.
 */
export type Tick = { kind: 'habit' | 'task'; id: string; done: boolean };

function isTick(data: unknown): data is Tick {
  const t = data as Partial<Tick> | null | undefined;
  return !!t && (t.kind === 'habit' || t.kind === 'task') && typeof t.id === 'string' && typeof t.done === 'boolean';
}

/** Saves a tick the same way the app would, always for today. Returns whether it understood the tap. */
export async function applyTick(db: Db, data: unknown, now: Moment): Promise<boolean> {
  if (!isTick(data)) return false;
  if (data.kind === 'task') {
    await (data.done ? completeTask(db, data.id, now) : reopenTask(db, data.id));
    return true;
  }
  const done = (await listEvents(db, data.id)).some((e) => e.kind === 'checkin' && e.localDate === now.localDate);
  if (data.done && !done) await logCheckIn(db, data.id, now);
  if (!data.done && done) await removeCheckIns(db, data.id, now.localDate);
  return true;
}
