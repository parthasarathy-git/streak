import type { MaterialColors } from '@expo/ui/jetpack-compose';

/**
 * The Dot matrix style: black, white and greys with one red. It fills in every Material role, so
 * the native Compose controls (switches, pickers, dialogs) take it on as well. Red is `tertiary`,
 * kept for "right now": today on a calendar, the current hour on a clock.
 */
const fixed = {
  primaryFixed: '#FFFFFF',
  primaryFixedDim: '#D6D6D3',
  onPrimaryFixed: '#000000',
  onPrimaryFixedVariant: '#3A3A3E',
  secondaryFixed: '#ECECEA',
  secondaryFixedDim: '#C9C9C6',
  onSecondaryFixed: '#000000',
  onSecondaryFixedVariant: '#3A3A3E',
  tertiaryFixed: '#D71921',
  tertiaryFixedDim: '#B0141B',
  onTertiaryFixed: '#FFFFFF',
  onTertiaryFixedVariant: '#FFFFFF',
  tertiary: '#D71921',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#D71921',
  onTertiaryContainer: '#FFFFFF',
  scrim: '#000000',
} as const;

const DARK: MaterialColors = {
  ...fixed,
  primary: '#FFFFFF',
  onPrimary: '#000000',
  primaryContainer: '#FFFFFF',
  onPrimaryContainer: '#000000',
  inversePrimary: '#000000',
  secondary: '#D6D6D3',
  onSecondary: '#000000',
  secondaryContainer: '#2E2E31',
  onSecondaryContainer: '#FFFFFF',
  background: '#000000',
  onBackground: '#FFFFFF',
  surface: '#000000',
  onSurface: '#FFFFFF',
  surfaceVariant: '#2E2E31',
  onSurfaceVariant: '#A3A3A8',
  surfaceTint: '#FFFFFF',
  inverseSurface: '#FFFFFF',
  inverseOnSurface: '#000000',
  // Red as text: lifted, so it reads on black.
  error: '#FF6B6B',
  onError: '#000000',
  errorContainer: '#4A0D10',
  onErrorContainer: '#FFD9D9',
  outline: '#7C7C81',
  outlineVariant: '#3A3A3E',
  surfaceBright: '#3A3A3E',
  surfaceDim: '#000000',
  surfaceContainer: '#1A1A1C',
  surfaceContainerHigh: '#232326',
  surfaceContainerHighest: '#3A3A3E',
  surfaceContainerLow: '#121213',
  surfaceContainerLowest: '#000000',
};

const LIGHT: MaterialColors = {
  ...fixed,
  primary: '#000000',
  onPrimary: '#FFFFFF',
  primaryContainer: '#000000',
  onPrimaryContainer: '#FFFFFF',
  inversePrimary: '#FFFFFF',
  secondary: '#3A3A3E',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#D6D6D3',
  onSecondaryContainer: '#000000',
  background: '#E6E6E4',
  onBackground: '#000000',
  surface: '#E6E6E4',
  onSurface: '#000000',
  surfaceVariant: '#D6D6D3',
  onSurfaceVariant: '#5C5C61',
  surfaceTint: '#000000',
  inverseSurface: '#000000',
  inverseOnSurface: '#FFFFFF',
  error: '#B0141B',
  onError: '#FFFFFF',
  errorContainer: '#FFD9D9',
  onErrorContainer: '#4A0D10',
  outline: '#77777C',
  outlineVariant: '#C9C9C6',
  surfaceBright: '#FFFFFF',
  surfaceDim: '#D6D6D3',
  surfaceContainer: '#FFFFFF',
  surfaceContainerHigh: '#FFFFFF',
  surfaceContainerHighest: '#D6D6D3',
  surfaceContainerLow: '#F2F2F0',
  surfaceContainerLowest: '#FFFFFF',
};

export const DOTS_PALETTE = { dark: DARK, light: LIGHT } as const;

/** Name the dot-matrix font is loaded under (Doto Black, SIL Open Font License). */
export const DOTS_FONT = 'Doto_900Black';

/**
 * A 9×9 drawing ("#" is a dot) as one SVG path on the 24dp icon grid, so dotted icons drop in
 * wherever a Material icon path goes.
 */
export function dotPath(rows: readonly string[]): string {
  const step = 24 / 9;
  const r = 1.25;
  let d = '';
  rows.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      if (cell !== '#') return;
      d += `M${((x + 0.5) * step - r).toFixed(2)} ${((y + 0.5) * step).toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    }),
  );
  return d;
}

/** How many of `count` dots to fill: any progress shows at least one, and only a finished bar shows them all. */
export function filledDots(progress: number, count: number): number {
  if (progress <= 0) return 0;
  if (progress >= 1) return count;
  return Math.min(count - 1, Math.max(1, Math.round(progress * count)));
}
