import { DOTS_PALETTE, dotPath, filledDots } from '../dots';

/** WCAG contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(['dark', 'light'] as const)('dot matrix palette, %s', (scheme) => {
  const c = DOTS_PALETTE[scheme];
  it.each([
    ['onSurface', 'surface'],
    ['onSurface', 'surfaceContainer'],
    ['onSurfaceVariant', 'surface'],
    ['onSurfaceVariant', 'surfaceContainer'],
    ['onPrimary', 'primary'],
    ['onPrimaryContainer', 'primaryContainer'],
    ['onSecondaryContainer', 'secondaryContainer'],
    ['error', 'surface'],
    ['error', 'surfaceContainer'],
    ['onTertiary', 'tertiary'],
  ] as const)('%s is readable on %s', (text, behind) => {
    expect(contrast(c[text], c[behind])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('dotPath', () => {
  it('draws one circle per #', () => {
    expect(dotPath(['#.#', '...', '.#.']).match(/M/g)).toHaveLength(3);
    expect(dotPath(['...'])).toBe('');
  });
});

describe('filledDots', () => {
  it('shows none, some or all', () => {
    expect(filledDots(0, 14)).toBe(0);
    expect(filledDots(0.5, 14)).toBe(7);
    expect(filledDots(1, 14)).toBe(14);
  });

  it('shows a dot for the smallest start, and keeps the last one for the finish', () => {
    expect(filledDots(0.001, 14)).toBe(1);
    expect(filledDots(0.999, 14)).toBe(13);
  });
});
