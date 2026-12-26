import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

import type { Db } from '@/lib/db';

/** Widgets are native code, so they exist only in an installed Android build, never in Expo Go. */
export const WIDGETS_SUPPORTED = Platform.OS === 'android' && !isRunningInExpoGo();

let timer: ReturnType<typeof setTimeout> | undefined;

/** Redraw the home screen widgets soon. Calls made close together are merged, and errors are only logged. */
export function requestWidgetRefresh(db: Db): void {
  if (!WIDGETS_SUPPORTED) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    // Loaded only here: the library throws on import where its native half is missing.
    import('./draw-all').then(({ drawAllWidgets }) => drawAllWidgets(db)).catch((e) => console.warn('[widgets] refresh failed', e));
    // Short, because Android pauses timers once the user leaves for the home screen to look.
  }, 100);
}
