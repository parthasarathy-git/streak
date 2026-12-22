import { diffDays, isValidLocalDate } from './dates';
import type { LocalDate, Moment, ValidationResult } from './types';

export const MAX_BACKDATE_DAYS = 7;
const MAX_BACKDATE_MS = MAX_BACKDATE_DAYS * 86_400_000;

/** Can a check-in be logged for `date`? Today, or up to 7 days back, never before the habit existed. */
export function validateCheckInDate(date: LocalDate, now: Moment, habitCreated: LocalDate): ValidationResult {
  if (!isValidLocalDate(date)) return { ok: false, reason: 'invalid' };
  const daysAgo = diffDays(date, now.localDate);
  if (daysAgo < 0) return { ok: false, reason: 'future' };
  if (diffDays(habitCreated, date) < 0) return { ok: false, reason: 'before-start' };
  if (daysAgo > MAX_BACKDATE_DAYS) return { ok: false, reason: 'too-old' };
  return { ok: true };
}

/** Can a slip be logged at `slipUtc`? Up to 7×24h back, never before the quit started. */
export function validateSlipTime(slipUtc: number, now: Moment, startUtc: number): ValidationResult {
  if (!Number.isFinite(slipUtc)) return { ok: false, reason: 'invalid' };
  if (slipUtc > now.utc) return { ok: false, reason: 'future' };
  if (slipUtc < startUtc) return { ok: false, reason: 'before-start' };
  if (now.utc - slipUtc > MAX_BACKDATE_MS) return { ok: false, reason: 'too-old' };
  return { ok: true };
}
