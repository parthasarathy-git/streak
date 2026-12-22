import { buildStats } from '../build';
import type { BuildHabit } from '../types';
import { at, backdatedCheckIn, checkIn, slip } from '../test-utils';

const daily: BuildHabit = { id: 'h', type: 'build', createdLocalDate: '2026-01-01', target: { kind: 'daily' } };
const weekly = (timesPerWeek: number): BuildHabit => ({
  id: 'h',
  type: 'build',
  createdLocalDate: '2026-01-01',
  target: { kind: 'weekly', timesPerWeek },
});
const MONDAY = 1;
const SUNDAY = 0;

describe('daily build habit', () => {
  it('has no streak without check-ins', () => {
    const s = buildStats(daily, [], at('2026-01-10'));
    expect(s).toMatchObject({ current: 0, best: 0, totalDays: 0, doneToday: false, unit: 'day' });
  });

  it('counts consecutive days ending today', () => {
    const events = [checkIn('2026-01-08'), checkIn('2026-01-09'), checkIn('2026-01-10')];
    expect(buildStats(daily, events, at('2026-01-10', '20:00'))).toMatchObject({
      current: 3,
      best: 3,
      totalDays: 3,
      doneToday: true,
    });
  });

  it('ignores event order and duplicate check-ins on one day', () => {
    const events = [checkIn('2026-01-10', '09:00'), checkIn('2026-01-08'), checkIn('2026-01-10', '21:00'), checkIn('2026-01-09')];
    expect(buildStats(daily, events, at('2026-01-10', '22:00'))).toMatchObject({ current: 3, totalDays: 3 });
  });

  it('ignores slip events', () => {
    const events = [checkIn('2026-01-09'), checkIn('2026-01-10'), slip('2026-01-10')];
    expect(buildStats(daily, events, at('2026-01-10'))).toMatchObject({ current: 2 });
  });

  describe('midnight', () => {
    it('keeps the streak alive all of today before checking in', () => {
      const events = [checkIn('2026-01-08'), checkIn('2026-01-09')];
      expect(buildStats(daily, events, at('2026-01-10', '23:59'))).toMatchObject({ current: 2, doneToday: false });
    });

    it('breaks the streak once a whole day passes without a check-in', () => {
      const events = [checkIn('2026-01-08'), checkIn('2026-01-09')];
      expect(buildStats(daily, events, at('2026-01-11', '00:01'))).toMatchObject({ current: 0, best: 2 });
    });

    it('counts 23:59 and 00:01 check-ins as two different days', () => {
      const events = [checkIn('2026-01-09', '23:59'), checkIn('2026-01-10', '00:01')];
      expect(buildStats(daily, events, at('2026-01-10', '00:02'))).toMatchObject({ current: 2, totalDays: 2 });
    });
  });

  describe('missed days', () => {
    it('resets the current streak but keeps best and total', () => {
      const events = [
        checkIn('2026-01-01'),
        checkIn('2026-01-02'),
        checkIn('2026-01-03'),
        checkIn('2026-01-04'),
        // missed 01-05
        checkIn('2026-01-06'),
        checkIn('2026-01-07'),
      ];
      expect(buildStats(daily, events, at('2026-01-07'))).toMatchObject({ current: 2, best: 4, totalDays: 6 });
    });

    it('takes the longest run as best even when it is not the first', () => {
      const events = ['01', '03', '04', '05', '07'].map((d) => checkIn(`2026-01-${d}`));
      expect(buildStats(daily, events, at('2026-01-20'))).toMatchObject({ current: 0, best: 3, totalDays: 5 });
    });
  });

  describe('time zone changes', () => {
    it('keeps the local date recorded at check-in time, even after moving zones', () => {
      // Checked in at 23:00 in India (UTC+5:30), then flew to London (UTC+0).
      const events = [checkIn('2026-01-09', '23:00', 330), checkIn('2026-01-10', '08:00', 0)];
      expect(buildStats(daily, events, at('2026-01-10', '09:00', 0))).toMatchObject({ current: 2, totalDays: 2 });
    });

    it('counts a repeated date once when flying west', () => {
      // Checked in on the 10th in Tokyo, flew to Honolulu and lived the 10th again there.
      const events = [
        checkIn('2026-01-09', '10:00', 540),
        checkIn('2026-01-10', '10:00', 540),
        checkIn('2026-01-10', '20:00', -600),
      ];
      expect(buildStats(daily, events, at('2026-01-10', '21:00', -600))).toMatchObject({ current: 2, totalDays: 2 });
    });

    it('survives a calendar date skipped by crossing the date line eastward in date', () => {
      // Monday 20:00 in Hawaii (UTC-10), overnight flight to Fiji (UTC+12), land Wednesday. Tuesday never happened.
      const events = [checkIn('2026-01-04', '20:00', -600), checkIn('2026-01-05', '20:00', -600), checkIn('2026-01-07', '22:00', 720)];
      expect(buildStats(daily, events, at('2026-01-07', '23:00', 720))).toMatchObject({ current: 3, best: 3, totalDays: 3 });
    });

    it('keeps the streak alive on arrival, before the first check-in after the skip', () => {
      const events = [checkIn('2026-01-05', '20:00', -600)];
      expect(buildStats(daily, events, at('2026-01-07', '18:00', 720))).toMatchObject({ current: 1, doneToday: false });
    });

    it('does not forgive a two-day gap in the same time zone', () => {
      const events = [checkIn('2026-01-05', '23:00', 720), checkIn('2026-01-07', '00:30', 720)];
      expect(buildStats(daily, events, at('2026-01-07', '01:00', 720))).toMatchObject({ current: 1, best: 1 });
    });

    it('does not forgive a skipped date when time zone moved west', () => {
      const events = [checkIn('2026-01-05', '20:00', 720), checkIn('2026-01-07', '08:00', -600)];
      expect(buildStats(daily, events, at('2026-01-07', '09:00', -600))).toMatchObject({ current: 1 });
    });

    it('does not forgive a gap after a small eastward move', () => {
      // London (UTC+0) to Dubai (UTC+4) cannot skip a whole date.
      const events = [checkIn('2026-01-05', '08:00', 0), checkIn('2026-01-07', '20:00', 240)];
      expect(buildStats(daily, events, at('2026-01-07', '21:00', 240))).toMatchObject({ current: 1 });
    });

    it('does not forgive a big eastward move if 48+ real hours passed', () => {
      // 00:30 Monday in Hawaii to 23:30 Wednesday in UTC+2: 59 hours apart, so Tuesday was lived.
      const events = [checkIn('2026-01-05', '00:30', -600), checkIn('2026-01-07', '23:30', 120)];
      expect(buildStats(daily, events, at('2026-01-07', '23:45', 120))).toMatchObject({ current: 1 });
    });
  });

  describe('backdated check-ins', () => {
    it('fills a gap and joins two runs', () => {
      const events = [
        checkIn('2026-01-05'),
        checkIn('2026-01-06'),
        checkIn('2026-01-08'),
        backdatedCheckIn('2026-01-07', at('2026-01-08', '09:00')),
      ];
      expect(buildStats(daily, events, at('2026-01-08', '10:00'))).toMatchObject({ current: 4, best: 4, totalDays: 4 });
    });

    it('can revive a streak that broke yesterday', () => {
      const events = [checkIn('2026-01-08'), backdatedCheckIn('2026-01-09', at('2026-01-10', '08:00'))];
      expect(buildStats(daily, events, at('2026-01-10', '08:01'))).toMatchObject({ current: 2, doneToday: false });
    });

    it('is not used as evidence of a date-line skip', () => {
      // A backdated event's UTC time is when it was logged, not when it happened.
      const events = [
        checkIn('2026-01-05', '20:00', -600),
        backdatedCheckIn('2026-01-07', at('2026-01-08', '01:00', 720)),
      ];
      expect(buildStats(daily, events, at('2026-01-08', '01:01', 720))).toMatchObject({ current: 1 });
    });
  });
});

describe('weekly build habit', () => {
  // Weeks of Monday 2026-01-05, 01-12, 01-19, 01-26.
  it('counts weeks that meet the target on distinct days', () => {
    const events = [
      checkIn('2026-01-05'), checkIn('2026-01-07'), checkIn('2026-01-09'),
      checkIn('2026-01-12'), checkIn('2026-01-13'), checkIn('2026-01-18'),
    ];
    const s = buildStats(weekly(3), events, at('2026-01-19'), { weekStartsOn: MONDAY });
    expect(s).toMatchObject({ unit: 'week', current: 2, best: 2, totalDays: 6, thisWeekCount: 0 });
  });

  it('does not count several check-ins on the same day toward the target', () => {
    const events = [checkIn('2026-01-05', '08:00'), checkIn('2026-01-05', '12:00'), checkIn('2026-01-05', '18:00')];
    expect(buildStats(weekly(3), events, at('2026-01-12'), { weekStartsOn: MONDAY })).toMatchObject({ current: 0, best: 0 });
  });

  it('does not break the streak during an unfinished week', () => {
    const events = [checkIn('2026-01-05'), checkIn('2026-01-06'), checkIn('2026-01-13')];
    const s = buildStats(weekly(2), events, at('2026-01-18', '23:00'), { weekStartsOn: MONDAY });
    expect(s).toMatchObject({ current: 1, thisWeekCount: 1, doneToday: false });
  });

  it('includes the current week once its target is met', () => {
    const events = [checkIn('2026-01-05'), checkIn('2026-01-06'), checkIn('2026-01-13'), checkIn('2026-01-14')];
    expect(buildStats(weekly(2), events, at('2026-01-14'), { weekStartsOn: MONDAY })).toMatchObject({ current: 2, thisWeekCount: 2 });
  });

  it('breaks after a finished week misses the target, keeping best', () => {
    const events = [
      checkIn('2026-01-05'), checkIn('2026-01-06'),
      checkIn('2026-01-12'), checkIn('2026-01-13'),
      checkIn('2026-01-19'), // week of 01-19 only 1 of 2
    ];
    const s = buildStats(weekly(2), events, at('2026-01-26'), { weekStartsOn: MONDAY });
    expect(s).toMatchObject({ current: 0, best: 2, totalDays: 5 });
  });

  it('respects the first day of the week from the locale', () => {
    // Sunday 01-11 and Monday 01-12 share a week when weeks start Sunday, but not when they start Monday.
    const events = [checkIn('2026-01-11'), checkIn('2026-01-12')];
    const now = at('2026-01-18');
    expect(buildStats(weekly(2), events, now, { weekStartsOn: SUNDAY })).toMatchObject({ best: 1 });
    expect(buildStats(weekly(2), events, now, { weekStartsOn: MONDAY })).toMatchObject({ best: 0 });
  });

  it('handles weeks that cross a year boundary', () => {
    // Week of Monday 2026-12-28 runs into 2027.
    const events = [checkIn('2026-12-21'), checkIn('2026-12-22'), checkIn('2026-12-31'), checkIn('2027-01-02')];
    expect(buildStats(weekly(2), events, at('2027-01-04'), { weekStartsOn: MONDAY })).toMatchObject({ current: 2 });
  });

  it('lets a backdated check-in complete last week', () => {
    const events = [
      checkIn('2026-01-05'), checkIn('2026-01-06'),
      checkIn('2026-01-12'),
      backdatedCheckIn('2026-01-16', at('2026-01-19', '08:00')),
    ];
    expect(buildStats(weekly(2), events, at('2026-01-19'), { weekStartsOn: MONDAY })).toMatchObject({ current: 2 });
  });

  it('defaults to Monday when no week start is given', () => {
    const events = [checkIn('2026-01-11'), checkIn('2026-01-12')];
    expect(buildStats(weekly(2), events, at('2026-01-18'))).toMatchObject({ best: 0 });
  });
});
