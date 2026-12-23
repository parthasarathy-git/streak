import { formatCount, formatElapsed, formatTimeOfDay, minutesOfDay, targetLabel, untilNextDay } from '../format';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('formatElapsed', () => {
  it('shows minutes under an hour', () => {
    expect(formatElapsed(0)).toBe('0m');
    expect(formatElapsed(59_999)).toBe('0m');
    expect(formatElapsed(45 * MIN)).toBe('45m');
  });

  it('shows hours and minutes under a day', () => {
    expect(formatElapsed(4 * HOUR + 12 * MIN)).toBe('4h 12m');
  });

  it('shows days and hours from one day', () => {
    expect(formatElapsed(3 * DAY + 4 * HOUR + 59 * MIN)).toBe('3d 4h');
    expect(formatElapsed(DAY)).toBe('1d 0h');
  });

  it('treats negative values as zero', () => {
    expect(formatElapsed(-5 * MIN)).toBe('0m');
  });
});

describe('formatCount', () => {
  it('pluralises', () => {
    expect(formatCount(0, 'day')).toBe('0 days');
    expect(formatCount(1, 'day')).toBe('1 day');
    expect(formatCount(2, 'week')).toBe('2 weeks');
  });
});

describe('targetLabel', () => {
  it('describes each habit kind', () => {
    expect(targetLabel({ type: 'build', target: { kind: 'daily' } })).toBe('Every day');
    expect(targetLabel({ type: 'build', target: { kind: 'weekly', timesPerWeek: 3 } })).toBe('3× a week');
    expect(targetLabel({ type: 'quit' })).toBe('Quit');
  });
});

describe('untilNextDay', () => {
  it('gives progress through the current 24 hours and what is left', () => {
    expect(untilNextDay(3 * DAY + 6 * HOUR)).toEqual({ progress: 0.25, nextDay: 4, label: '18h to day 4' });
    expect(untilNextDay(30 * MIN)).toEqual({ progress: 30 / 1440, nextDay: 1, label: '23h 30m to day 1' });
    expect(untilNextDay(DAY - 5 * MIN)).toMatchObject({ label: '5m to day 1' });
  });
});

describe('time of day', () => {
  it('shows minutes after midnight as a clock time', () => {
    // The exact style (8:00 PM or 20:00) follows the phone's locale; the numbers don't.
    expect(formatTimeOfDay(20 * 60)).toMatch(/^(8:00\s?(PM|pm|p\.m\.)|20:00)$/);
    expect(formatTimeOfDay(7 * 60 + 5)).toMatch(/0?7:05/);
  });

  it('reads the time of day from a picked time', () => {
    expect(minutesOfDay(new Date(2026, 0, 1, 20, 30))).toBe(1230);
    expect(minutesOfDay(new Date(2026, 0, 1, 0, 0))).toBe(0);
  });
});
