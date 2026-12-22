import { useCalendars } from 'expo-localization';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { weekStartFromLocale } from '@/lib/habit-form';
import { captureMoment, type Moment, type Weekday } from '@/lib/streak';

/** How often to refresh "now" while a screen is open (quit timers, midnight rollover). */
const TICK_MS = 30_000;

/**
 * The current moment, refreshed on a timer and whenever the app returns to the foreground
 * (Android pauses JS timers in the background). Call `refresh` after a change.
 */
export function useNow(): [Moment, () => void] {
  const [now, setNow] = useState(captureMoment);
  const refresh = useCallback(() => setNow(captureMoment()), []);
  useEffect(() => {
    const tick = refresh;
    const timer = setInterval(tick, TICK_MS);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && tick());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);
  return [now, refresh];
}

/** First day of the week from the phone's locale settings. */
export function useWeekStart(): Weekday {
  const [calendar] = useCalendars();
  return weekStartFromLocale(calendar.firstWeekday);
}
