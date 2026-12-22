import { buildStats } from '../../streak/build';
import { quitStats } from '../../streak/quit';
import { at, DAY } from '../../streak/test-utils';
import { deleteEvent, listEvents, logCheckIn, logSlip, removeCheckIns, restoreEvents } from '../events';
import { archiveHabit, createHabit } from '../habits';
import { migrateDbIfNeeded } from '../migrate';
import { openTestDb } from '../test-db';
import type { StoredBuildHabit, StoredQuitHabit } from '../types';

const created = at('2026-01-01', '08:00', 330);

async function setup() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  const build = (await createHabit(db, { type: 'build', name: 'Read', target: { kind: 'daily' } }, created)) as StoredBuildHabit;
  const quit = (await createHabit(db, { type: 'quit', name: 'Sugar', startUtc: created.utc }, created)) as StoredQuitHabit;
  return { db, build, quit };
}

describe('logCheckIn', () => {
  it('stores UTC time, local date and time zone for a check-in made now', async () => {
    const { db, build } = await setup();
    const now = at('2026-01-05', '23:50', 330);
    const r = await logCheckIn(db, build.id, now);

    expect(r).toEqual({
      ok: true,
      event: {
        id: expect.any(String),
        habitId: build.id,
        kind: 'checkin',
        utc: now.utc,
        localDate: '2026-01-05',
        tzOffsetMin: 330,
        backdated: false,
      },
    });
    expect(await listEvents(db, build.id)).toEqual([r.ok && r.event]);
  });

  it('stores a backdated check-in under the day it counts for', async () => {
    const { db, build } = await setup();
    const now = at('2026-01-05', '09:00', 330);
    const r = await logCheckIn(db, build.id, now, '2026-01-04');
    expect(r).toMatchObject({ ok: true, event: { localDate: '2026-01-04', utc: now.utc, backdated: true } });
  });

  it('enforces the backdating rules', async () => {
    const { db, build } = await setup();
    const now = at('2026-01-20', '09:00', 330);
    expect(await logCheckIn(db, build.id, now, '2026-01-12')).toEqual({ ok: false, reason: 'too-old' });
    expect(await logCheckIn(db, build.id, now, '2026-01-21')).toEqual({ ok: false, reason: 'future' });
    expect(await logCheckIn(db, build.id, at('2026-01-03'), '2025-12-31')).toEqual({ ok: false, reason: 'before-start' });
    expect(await listEvents(db, build.id)).toEqual([]);
  });

  it('refuses check-ins on quit habits, archived habits and unknown habits', async () => {
    const { db, build, quit } = await setup();
    const now = at('2026-01-05');
    expect(await logCheckIn(db, quit.id, now)).toEqual({ ok: false, reason: 'wrong-type' });
    expect(await logCheckIn(db, 'nope', now)).toEqual({ ok: false, reason: 'not-found' });
    await archiveHabit(db, build.id, now);
    expect(await logCheckIn(db, build.id, now)).toEqual({ ok: false, reason: 'archived' });
  });
});

describe('logSlip', () => {
  it('stores a slip at the current moment', async () => {
    const { db, quit } = await setup();
    const now = at('2026-01-05', '21:00', 330);
    expect(await logSlip(db, quit.id, now)).toMatchObject({
      ok: true,
      event: { kind: 'slip', utc: now.utc, localDate: '2026-01-05', tzOffsetMin: 330, backdated: false },
    });
  });

  it('stores a backdated slip with the local date it happened on', async () => {
    const { db, quit } = await setup();
    const now = at('2026-01-05', '01:00', 330);
    const when = at('2026-01-04', '22:30', 330).utc;
    expect(await logSlip(db, quit.id, now, when)).toMatchObject({
      ok: true,
      event: { utc: when, localDate: '2026-01-04', backdated: true },
    });
  });

  it('enforces the slip time rules', async () => {
    const { db, quit } = await setup();
    const now = at('2026-01-20', '09:00', 330);
    expect(await logSlip(db, quit.id, now, now.utc + 1)).toEqual({ ok: false, reason: 'future' });
    expect(await logSlip(db, quit.id, now, now.utc - 8 * DAY)).toEqual({ ok: false, reason: 'too-old' });
    expect(await logSlip(db, quit.id, at('2026-01-02', '08:00', 330), created.utc - 1)).toEqual({
      ok: false,
      reason: 'before-start',
    });
  });

  it('refuses slips on build habits', async () => {
    const { db, build } = await setup();
    expect(await logSlip(db, build.id, at('2026-01-05'))).toEqual({ ok: false, reason: 'wrong-type' });
  });
});

describe('events feed the streak logic', () => {
  it('computes build stats from stored check-ins', async () => {
    const { db, build } = await setup();
    for (const d of ['2026-01-02', '2026-01-03', '2026-01-04']) await logCheckIn(db, build.id, at(d, '20:00', 330));
    const stats = buildStats(build, await listEvents(db, build.id), at('2026-01-05', '08:00', 330));
    expect(stats).toMatchObject({ current: 3, best: 3, totalDays: 3, doneToday: false });
  });

  it('keeps best streak after a slip', async () => {
    const { db, quit } = await setup();
    await logSlip(db, quit.id, at('2026-01-06', '08:00', 330));
    const stats = quitStats(quit, await listEvents(db, quit.id), at('2026-01-08', '08:00', 330));
    expect(stats).toMatchObject({ currentDays: 2, bestDays: 5, totalDays: 7, slipCount: 1 });
  });

  it('lists events oldest first', async () => {
    const { db, build } = await setup();
    await logCheckIn(db, build.id, at('2026-01-04', '09:00', 330));
    await logCheckIn(db, build.id, at('2026-01-04', '10:00', 330), '2026-01-03');
    await logCheckIn(db, build.id, at('2026-01-02', '09:00', 330));
    expect((await listEvents(db, build.id)).map((e) => e.localDate)).toEqual(['2026-01-02', '2026-01-04', '2026-01-03']);
  });
});

describe('deleteEvent', () => {
  it('removes a mistaken entry', async () => {
    const { db, build } = await setup();
    const r = await logCheckIn(db, build.id, at('2026-01-04'));
    if (!r.ok) throw new Error('setup failed');
    await deleteEvent(db, r.event.id);
    expect(await listEvents(db, build.id)).toEqual([]);
  });
});

describe('removeCheckIns', () => {
  it('removes every check-in for that day and returns them', async () => {
    const { db, build } = await setup();
    await logCheckIn(db, build.id, at('2026-01-04', '09:00'));
    await logCheckIn(db, build.id, at('2026-01-04', '21:00'));
    await logCheckIn(db, build.id, at('2026-01-05', '09:00'));
    const removed = await removeCheckIns(db, build.id, '2026-01-04');
    expect(removed.map((e) => e.localDate)).toEqual(['2026-01-04', '2026-01-04']);
    expect((await listEvents(db, build.id)).map((e) => e.localDate)).toEqual(['2026-01-05']);
  });

  it('leaves other habits alone', async () => {
    const { db, build } = await setup();
    const other = await createHabit(db, { type: 'build', name: 'Other', target: { kind: 'daily' } }, created);
    await logCheckIn(db, other.id, at('2026-01-04'));
    expect(await removeCheckIns(db, build.id, '2026-01-04')).toEqual([]);
    expect(await listEvents(db, other.id)).toHaveLength(1);
  });
});

describe('restoreEvents', () => {
  it('puts removed events back exactly as they were', async () => {
    const { db, build } = await setup();
    const r = await logCheckIn(db, build.id, at('2026-01-04', '09:00', 330), '2026-01-03');
    const before = await listEvents(db, build.id);
    const removed = await removeCheckIns(db, build.id, '2026-01-03');
    await restoreEvents(db, removed);
    expect(await listEvents(db, build.id)).toEqual(before);
    expect(r.ok && before[0].id).toBe(r.ok && r.event.id);
  });
});
