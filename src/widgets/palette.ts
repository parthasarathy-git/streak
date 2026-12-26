import { getMaterialColors, isDynamicColorAvailable, type MaterialColors } from '@expo/ui/jetpack-compose';

import type { Settings } from '@/lib/db';
import { DOTS_PALETTE } from '@/theme/dots';
import { PURE_BLACK, themeSeed } from '@/theme/presets';

/** Colours and style for one drawing of a widget. */
export interface Look {
  c: MaterialColors;
  dots: boolean;
}

type Prefs = Pick<Settings, 'appStyle' | 'pureBlack' | 'wallpaperColors' | 'colorPreset'>;

/** The app's palette without hooks, since widgets are also drawn while the app is closed. Mirrors `useStylePalette`. */
export function widgetLook(prefs: Prefs, scheme: 'light' | 'dark'): Look {
  if (prefs.appStyle === 'dots') return { c: DOTS_PALETTE[scheme], dots: true };
  const base = getMaterialColors({ scheme, seedColor: themeSeed(prefs, isDynamicColorAvailable) });
  return { c: prefs.pureBlack && scheme === 'dark' ? { ...base, ...PURE_BLACK } : base, dots: false };
}
