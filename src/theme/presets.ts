import type { MaterialColors } from '@expo/ui/jetpack-compose';

import type { Settings } from '@/lib/db';

/** Colour presets. Each is a seed: Material generates the full light and dark palette from it. */
export const PRESETS = [
  { id: 'ember', name: 'Ember', seed: '#C4501C' },
  { id: 'moss', name: 'Moss', seed: '#5B7F3A' },
  { id: 'ocean', name: 'Ocean', seed: '#1F6FA8' },
  { id: 'plum', name: 'Plum', seed: '#7B4A9E' },
  { id: 'rose', name: 'Rose', seed: '#B8466A' },
  { id: 'slate', name: 'Slate', seed: '#5A6470' },
] as const;

export function presetSeed(id: string): string {
  return (PRESETS.find((p) => p.id === id) ?? PRESETS[0]).seed;
}

/** The seed to theme with, or undefined to take colours from the wallpaper. */
export function themeSeed(prefs: Pick<Settings, 'wallpaperColors' | 'colorPreset'>, dynamicAvailable: boolean): string | undefined {
  return dynamicAvailable && prefs.wallpaperColors ? undefined : presetSeed(prefs.colorPreset);
}

/**
 * Pure black for AMOLED screens: the background roles go to #000000. Containers (cards, list
 * groups) keep their tinted dark grey so they stay visible against the black.
 */
export const PURE_BLACK: Partial<MaterialColors> = {
  background: '#000000',
  surface: '#000000',
  surfaceDim: '#000000',
  surfaceContainerLowest: '#000000',
};
