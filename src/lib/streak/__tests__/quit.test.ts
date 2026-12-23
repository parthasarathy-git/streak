import { quitStats } from '../quit';
import type { QuitHabit } from '../types';
import { at, checkIn, DAY, HOUR, slip } from '../test-utils';

const start = at('2026-01-01', '08:00');
const habit: QuitHabit = { id: 'h', type: 'quit', startUtc: start.utc };

describe('quit habit', () => {
  it('runs from the start time with no slips', () => {
    const s = quitStats(habit, [], { ...at('2026-01-04', '20:00') });
    expect(s).toMatchObject({ currentMs: 3 * DAY + 12 * HOUR, currentDays: 3, bestDays: 3, totalDays: 3, slipCount: 0 });
  });

  it('counts full 24-hour periods, not calendar dates', () => {
    // 23:59 after start, crossing local midnight, is still day 0.
    const s = quitStats(habit, [], { ...at('2026-01-02', '07:59') });
    expect(s.currentDays).toBe(0);
    expect(quitStats(habit, [], { ...at('2026-01-02', '08:00') }).currentDays).toBe(1);
  });

  it('restarts the current run at the latest slip, keeping best and total', () => {
    const events = [slip('2026-01-06', '08:00'), slip('2026-01-09', '20:00')];
    const s = quitStats(habit, events, at('2026-01-11', '20:00'));
    // runs: 5d, 3d12h, 2d (current)
    expect(s).toMatchObject({ currentDays: 2, bestDays: 5, totalDays: 10, slipCount: 2 });
    expect(s.bestMs).toBe(5 * DAY);
  });

  it('treats the current run as best when it is the longest', () => {
    const s = quitStats(habit, [slip('2026-01-02', '08:00')], at('2026-01-20', '08:00'));
    expect(s).toMatchObject({ currentDays: 18, bestDays: 18, totalDays: 19 });
  });

  it('handles a slip exactly at the start time', () => {
    const s = quitStats(habit, [slip('2026-01-01', '08:00')], at('2026-01-03', '08:00'));
    expect(s).toMatchObject({ currentDays: 2, bestDays: 2, slipCount: 1 });
  });

  it('ignores event order, check-ins, and slips outside the run window', () => {
    const events = [
      slip('2026-01-09', '20:00'),
      checkIn('2026-01-08'),
      slip('2026-01-06', '08:00'),
      slip('2025-12-31', '08:00'), // before start
      slip('2026-02-01', '08:00'), // in the future
    ];
    expect(quitStats(habit, events, at('2026-01-11', '20:00'))).toMatchObject({ currentDays: 2, bestDays: 5, slipCount: 2 });
  });

  it('is not affected by time zone or DST changes', () => {
    // Same instants expressed in different offsets give identical results.
    const a = quitStats(habit, [slip('2026-01-06', '08:00', 0)], at('2026-01-10', '08:00', 0));
    const b = quitStats(habit, [slip('2026-01-06', '13:30', 330)], at('2026-01-10', '03:00', -300));
    expect(b).toEqual(a);
  });

  it('splits an earlier run when a slip is backdated into it', () => {
    const before = quitStats(habit, [], at('2026-01-11', '08:00'));
    const after = quitStats(habit, [slip('2026-01-04', '08:00')], at('2026-01-11', '08:00'));
    expect(before).toMatchObject({ currentDays: 10, bestDays: 10 });
    expect(after).toMatchObject({ currentDays: 7, bestDays: 7, totalDays: 10 });
  });

  it('has zero stats before the start time', () => {
    expect(quitStats(habit, [], at('2026-01-01', '07:00'))).toMatchObject({ currentMs: 0, bestMs: 0, totalDays: 0 });
  });

  it('stops counting when the habit is archived', () => {
    const archived: QuitHabit = { ...habit, archivedUtc: at('2026-01-11', '08:00').utc };
    const s = quitStats(archived, [slip('2026-01-04', '08:00')], at('2026-03-01', '08:00'));
    expect(s).toMatchObject({ currentDays: 7, bestDays: 7, totalDays: 10, slipCount: 1 });
  });

  it('keeps counting while the habit is not archived', () => {
    expect(quitStats({ ...habit, archivedUtc: null }, [], at('2026-01-11', '08:00')).currentDays).toBe(10);
  });
});
