import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { startUpdateChecks } from '@/lib/update-store';

/** Runs the daily update check once per app start. Renders nothing. */
export function UpdateBridge() {
  const db = useSQLiteContext();
  useEffect(() => {
    startUpdateChecks(db).catch((e) => console.warn('[updates] start failed', e));
  }, [db]);
  return null;
}
