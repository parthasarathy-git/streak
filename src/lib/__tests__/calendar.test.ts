import { monthCells, shiftMonth } from '../calendar';
import { at, backdatedCheckIn, checkIn } from '../streak/test-utils';
import type { BuildHabit } from '../streak/types';

const habit: BuildHabit = { id: 'h', type: 'build', createdLocalDate: '2026-12-01', target: { kind: 'daily' } };
const MONDAY = 1;
const SUNDAY = 0;
// 2026-12-23 is a Wednesday. December 2026 starts on a Tuesday and has 31 days.
const now = at('2026-12-23', '10:00');
const dec = { year: 2026, month: 12 };

describe('monthCells', () => {
  it('lays the month out in full weeks from the locale week start', () => {
    const weeks = monthCells(habit, [], now, MONDAY, dec);
    expect(weeks).toHaveLength(5);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    // Monday 30 Nov is padding; Tuesday 1 Dec is the first real day.
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]?.date).toBe('2026-12-01');
    expect(weeks[4][3]?.date).toBe('2026-12-31');
    expect(weeks[4][4]).toBeNull();
  });

  it('starts weeks on Sunday when the locale does', () => {
    const weeks = monthCells(habit, [], now, SUNDAY, dec);
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]).toBeNull();
    expect(weeks[0][2]?.date).toBe('2026-12-01');
  });

  it('marks done, today, future and fill-in-able days', () => {
    const events = [checkIn('2026-12-21'), backdatedCheckIn('2026-12-19', at('2026-12-21'))];
    const cells = monthCells(habit, events, now, MONDAY, dec).flat().filter((c) => c !== null);
    const find = (d: string) => cells.find((c) => c.date === d)!;
    expect(find('2026-12-19').done).toBe(true);
    expect(find('2026-12-21').done).toBe(true);
    expect(find('2026-12-23')).toMatchObject({ isToday: true, canCheckIn: true });
    expect(find('2026-12-24')).toMatchObject({ isFuture: true, canCheckIn: false });
    expect(find('2026-12-16')).toMatchObject({ canCheckIn: true }); // exactly 7 days back
    expect(find('2026-12-15')).toMatchObject({ canCheckIn: false }); // 8 days back
    expect(find('2026-12-21').canCheckIn).toBe(false); // already done
  });

  it('fades days before the habit was created', () => {
    const fresh: BuildHabit = { ...habit, createdLocalDate: '2026-12-20' };
    const cells = monthCells(fresh, [], now, MONDAY, dec).flat().filter((c) => c !== null);
    expect(cells.filter((c) => c.beforeStart)).toHaveLength(19);
  });
});

describe('shiftMonth', () => {
  it('moves across year boundaries', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth({ year: 2026, month: 6 }, -1)).toEqual({ year: 2026, month: 5 });
  });
});

describe('unchecking in the calendar', () => {
  it('allows removing done days inside the 7-day window only', () => {
    const events = [checkIn('2026-12-23'), checkIn('2026-12-16'), checkIn('2026-12-15')];
    const cells = monthCells(habit, events, now, MONDAY, dec).flat().filter((c) => c !== null);
    const find = (d: string) => cells.find((c) => c.date === d)!;
    expect(find('2026-12-23').canUncheck).toBe(true);
    expect(find('2026-12-16').canUncheck).toBe(true);
    expect(find('2026-12-15').canUncheck).toBe(false);
    expect(find('2026-12-22').canUncheck).toBe(false); // not done
  });
});
