import { addDays, captureMoment, diffDays, isValidLocalDate, startOfWeek, toLocalDate, weekday } from '../dates';

describe('toLocalDate', () => {
  const utc = Date.UTC(2026, 0, 15, 23, 30); // 2026-01-15 23:30 UTC

  it('uses the offset to pick the local calendar date', () => {
    expect(toLocalDate(utc, 0)).toBe('2026-01-15');
    expect(toLocalDate(utc, 330)).toBe('2026-01-16'); // India, UTC+5:30
    expect(toLocalDate(utc, -300)).toBe('2026-01-15'); // New York, UTC-5
  });

  it('puts 23:59 and 00:01 local on different dates', () => {
    const offset = 330;
    const before = Date.UTC(2026, 0, 15, 23, 59) - offset * 60_000;
    const after = Date.UTC(2026, 0, 16, 0, 1) - offset * 60_000;
    expect(toLocalDate(before, offset)).toBe('2026-01-15');
    expect(toLocalDate(after, offset)).toBe('2026-01-16');
  });
});

describe('captureMoment', () => {
  it('records UTC, local date and offset from the device clock', () => {
    const d = new Date(2026, 5, 1, 0, 5); // local midnight + 5 min, in whatever TZ the test runs
    const m = captureMoment(d);
    expect(m.utc).toBe(d.getTime());
    expect(m.localDate).toBe('2026-06-01');
    expect(m.tzOffsetMin).toBe(-d.getTimezoneOffset());
  });
});

describe('date arithmetic', () => {
  it('adds days across month, year and leap-day boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('diffs dates in whole days, unaffected by DST', () => {
    expect(diffDays('2026-03-01', '2026-03-31')).toBe(30); // spans a DST change in many regions
    expect(diffDays('2026-12-31', '2026-01-01')).toBe(-364);
  });

  it('finds the weekday (0 = Sunday)', () => {
    expect(weekday('2026-12-20')).toBe(0);
    expect(weekday('2026-12-21')).toBe(1);
  });

  it('finds the start of the week for any first weekday', () => {
    // 2026-12-23 is a Wednesday
    expect(startOfWeek('2026-12-23', 1)).toBe('2026-12-21'); // Monday-first
    expect(startOfWeek('2026-12-23', 0)).toBe('2026-12-20'); // Sunday-first
    expect(startOfWeek('2026-12-23', 6)).toBe('2026-12-19'); // Saturday-first
    expect(startOfWeek('2026-12-21', 1)).toBe('2026-12-21'); // already the start
  });

  it('validates local date strings', () => {
    expect(isValidLocalDate('2026-02-28')).toBe(true);
    expect(isValidLocalDate('2026-02-30')).toBe(false);
    expect(isValidLocalDate('2026-2-3')).toBe(false);
    expect(isValidLocalDate('nope')).toBe(false);
  });
});
