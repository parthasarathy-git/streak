import { MAX_BACKDATE_DAYS, validateCheckInDate, validateSlipTime } from '../validate';
import { at, DAY } from '../test-utils';

describe('validateCheckInDate', () => {
  const now = at('2026-01-20', '10:00');
  const created = '2026-01-01';

  it('allows today', () => {
    expect(validateCheckInDate('2026-01-20', now, created)).toEqual({ ok: true });
  });

  it(`allows backdating up to ${MAX_BACKDATE_DAYS} days`, () => {
    expect(MAX_BACKDATE_DAYS).toBe(7);
    expect(validateCheckInDate('2026-01-13', now, created)).toEqual({ ok: true });
    expect(validateCheckInDate('2026-01-12', now, created)).toEqual({ ok: false, reason: 'too-old' });
  });

  it('rejects future dates', () => {
    expect(validateCheckInDate('2026-01-21', now, created)).toEqual({ ok: false, reason: 'future' });
  });

  it('rejects dates before the habit was created', () => {
    expect(validateCheckInDate('2026-01-18', now, '2026-01-19')).toEqual({ ok: false, reason: 'before-start' });
  });

  it('rejects malformed dates', () => {
    expect(validateCheckInDate('2026-1-20', now, created)).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('validateSlipTime', () => {
  const now = at('2026-01-20', '10:00');
  const startUtc = at('2026-01-01', '08:00').utc;

  it('allows now and up to 7 days back', () => {
    expect(validateSlipTime(now.utc, now, startUtc)).toEqual({ ok: true });
    expect(validateSlipTime(now.utc - 7 * DAY, now, startUtc)).toEqual({ ok: true });
  });

  it('rejects slips older than 7 days', () => {
    expect(validateSlipTime(now.utc - 7 * DAY - 1, now, startUtc)).toEqual({ ok: false, reason: 'too-old' });
  });

  it('rejects future slips and slips before the start', () => {
    expect(validateSlipTime(now.utc + 1, now, startUtc)).toEqual({ ok: false, reason: 'future' });
    expect(validateSlipTime(now.utc - DAY - 1, now, now.utc - DAY)).toEqual({ ok: false, reason: 'before-start' });
  });
});
