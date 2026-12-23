import { PRESETS, presetSeed, PURE_BLACK, themeSeed } from '../presets';

describe('colour presets', () => {
  it('offers six presets, Ember first with the old fallback seed', () => {
    expect(PRESETS.map((p) => p.name)).toEqual(['Ember', 'Moss', 'Ocean', 'Plum', 'Rose', 'Slate']);
    expect(PRESETS[0].seed).toBe('#C4501C');
  });

  it('falls back to Ember for an unknown preset', () => {
    expect(presetSeed('ocean')).toBe(PRESETS.find((p) => p.id === 'ocean')!.seed);
    expect(presetSeed('gone')).toBe('#C4501C');
  });
});

describe('themeSeed', () => {
  it('uses the wallpaper (no seed) when it is on and the phone supports it', () => {
    expect(themeSeed({ wallpaperColors: true, colorPreset: 'moss' }, true)).toBeUndefined();
  });

  it('uses the preset when wallpaper colours are off', () => {
    expect(themeSeed({ wallpaperColors: false, colorPreset: 'moss' }, true)).toBe(presetSeed('moss'));
  });

  it('uses the preset on phones without wallpaper colours, even if the setting is on', () => {
    expect(themeSeed({ wallpaperColors: true, colorPreset: 'plum' }, false)).toBe(presetSeed('plum'));
  });
});

describe('PURE_BLACK', () => {
  it('blackens the background roles but keeps card containers tinted', () => {
    expect(PURE_BLACK).toMatchObject({ background: '#000000', surface: '#000000' });
    expect(PURE_BLACK).not.toHaveProperty('surfaceContainer');
  });
});
