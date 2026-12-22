import { buildProgress, isMilestone, quitProgress } from '../progress';
import { DAY, HOUR } from '../streak/test-utils';
import type { BuildStats, BuildTarget, QuitStats } from '../streak/types';

const daily: BuildTarget = { kind: 'daily' };
const weekly: BuildTarget = { kind: 'weekly', timesPerWeek: 3 };

const build = (over: Partial<BuildStats>): BuildStats => ({
  unit: 'day',
  current: 0,
  best: 0,
  totalDays: 0,
  doneToday: false,
  ...over,
});
const quit = (over: Partial<QuitStats>): QuitStats => ({
  currentMs: 0,
  currentDays: 0,
  bestMs: 0,
  bestDays: 0,
  totalDays: 0,
  slipCount: 0,
  ...over,
});

describe('isMilestone', () => {
  it('is every 7 days, never 0', () => {
    expect([0, 1, 6, 7, 8, 14, 21].map(isMilestone)).toEqual([false, false, false, true, false, true, true]);
  });
});

describe('buildProgress: daily', () => {
  it('fills toward the next multiple of 7', () => {
    expect(buildProgress(build({ current: 3, best: 3, totalDays: 3 }), daily)).toMatchObject({
      progress: 3 / 7,
      label: '7 days',
    });
    expect(buildProgress(build({ current: 10, best: 10, totalDays: 10 }), daily)).toMatchObject({
      progress: 3 / 7,
      label: '14 days',
    });
  });

  it('is full on the day a milestone is reached', () => {
    expect(buildProgress(build({ current: 7, best: 7, totalDays: 7 }), daily)).toMatchObject({ progress: 1, label: '7 days' });
    expect(buildProgress(build({ current: 14, best: 14, totalDays: 14 }), daily)).toMatchObject({ progress: 1, label: '14 days' });
  });

  it('is empty before the first check-in', () => {
    expect(buildProgress(build({}), daily)).toEqual({ progress: 0, label: '7 days', message: 'Fresh start' });
  });

  it('picks the first matching message', () => {
    const msg = (s: Partial<BuildStats>) => buildProgress(build(s), daily).message;
    expect(msg({ current: 0, best: 12, totalDays: 20 })).toBe('New chain · best 12 days');
    expect(msg({ current: 12, best: 12, totalDays: 30 })).toBe('Consistent · 12 days without a miss');
    expect(msg({ current: 4, best: 4, totalDays: 4 })).toBe('Building · 4 days in a row');
    expect(msg({ current: 1, best: 1, totalDays: 1 })).toBe('Building · 1 day in a row');
    expect(msg({ current: 10, best: 12, totalDays: 30 })).toBe('Close · 2 days to beat your best');
    expect(msg({ current: 11, best: 12, totalDays: 30 })).toBe('Close · 1 day to beat your best');
    expect(msg({ current: 5, best: 12, totalDays: 30 })).toBe('Back on track · 5 days');
  });
});

describe('buildProgress: weekly', () => {
  const weeks = (s: Partial<BuildStats>) => build({ unit: 'week', ...s });

  it("shows this week's check-ins against the target", () => {
    expect(buildProgress(weeks({ current: 1, best: 1, totalDays: 4, thisWeekCount: 2 }), weekly)).toMatchObject({
      progress: 2 / 3,
      label: '2 of 3 this week',
    });
  });

  it('caps progress at full when over the target', () => {
    expect(buildProgress(weeks({ current: 1, best: 1, totalDays: 4, thisWeekCount: 4 }), weekly).progress).toBe(1);
  });

  it('counts in weeks, consistent from 2 weeks', () => {
    const msg = (s: Partial<BuildStats>) => buildProgress(weeks({ thisWeekCount: 0, ...s }), weekly).message;
    expect(msg({ current: 3, best: 3, totalDays: 9 })).toBe('Consistent · 3 weeks on target');
    expect(msg({ current: 1, best: 1, totalDays: 3 })).toBe('Building · 1 week in a row');
    expect(msg({ current: 0, best: 4, totalDays: 12 })).toBe('New chain · best 4 weeks');
    expect(msg({ current: 2, best: 4, totalDays: 12 })).toBe('Close · 2 weeks to beat your best');
  });
});

describe('quitProgress', () => {
  it('fills with time clean toward the next 7 days', () => {
    expect(quitProgress(quit({ currentMs: 3.5 * DAY, currentDays: 3, bestMs: 3.5 * DAY, bestDays: 3 }))).toMatchObject({
      progress: 0.5,
      label: '7 days',
    });
    expect(quitProgress(quit({ currentMs: 10.5 * DAY, currentDays: 10, bestMs: 10.5 * DAY, bestDays: 10 }))).toMatchObject({
      progress: 0.5,
      label: '14 days',
    });
  });

  it('starts at day one for a new habit', () => {
    expect(quitProgress(quit({ currentMs: HOUR }))).toEqual({ progress: HOUR / (7 * DAY), label: '7 days', message: 'Day one' });
  });

  it('picks the first matching message', () => {
    const msg = (s: Partial<QuitStats>) => quitProgress(quit(s)).message;
    expect(msg({ currentDays: 0, bestDays: 9, slipCount: 1 })).toBe('Fresh start · best 9 days');
    expect(msg({ currentDays: 12, bestDays: 12 })).toBe('Determined · 12 days clean');
    expect(msg({ currentDays: 4, bestDays: 4 })).toBe('Holding on · 4 days clean');
    expect(msg({ currentDays: 1, bestDays: 1 })).toBe('Holding on · 1 day clean');
    expect(msg({ currentDays: 7, bestDays: 9, slipCount: 1 })).toBe('Close · 2 days to beat your best');
    expect(msg({ currentDays: 3, bestDays: 9, slipCount: 1 })).toBe('Back at it · 3 days clean');
  });
});
