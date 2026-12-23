# Appearance settings: theme, pure black, colour presets

Short design. Approved 2026-12-23.

## Intent

Let people choose how Streak looks: follow the system or force light or dark, use true black on AMOLED screens, and pick the app's colour instead of always taking it from the wallpaper.

## Approaches

- **Colour presets: seed colours (chosen).** Each preset is one seed colour. Material generates the full palette from it, in light and dark, and the native Compose controls are restyled the same way.
- **Whole themes (rejected).** Fixed, hand-picked palettes such as "Midnight". Every role would need hand tuning for light and dark, and they would drift away from Material You.

## Behaviour

A new Appearance group sits at the top of Settings:

- **Theme**: System, Light or Dark, as segmented buttons. Default: System. Applied with `Appearance.setColorScheme`, so all code reading `useColorScheme()` follows it.
- **Pure black**: off by default. Applies only in dark mode. The background, surface, surfaceDim and surfaceContainerLowest roles become `#000000`. Cards keep their tinted dark containers, so they stay visible on black.
- **Wallpaper colours**: on by default. Shown only on Android 12+, where dynamic colour exists.
- **Colour**: swatches for Ember, Moss, Ocean, Plum, Rose and Slate. Shown when wallpaper colours are off or unavailable. Default: Ember, `#C4501C`, which was the old fallback. Each swatch shows its preset's primary colour in the current light or dark mode.

Changes apply at once. Choices are saved in the settings table under the keys `theme_mode`, `pure_black`, `wallpaper_colors` and `color_preset`. The theme loads before the first frame, while the splash screen is still up, so the app never flashes the default theme. An unknown preset id falls back to Ember.

## Build steps

1. Settings: add the four fields and defaults, with tests.
2. `src/theme/presets.ts`: `PRESETS`, `presetSeed(id)`, `themeSeed(prefs, dynamicAvailable)`, `PURE_BLACK`, with tests.
3. `src/theme/m3.tsx`: `AppearanceProvider`, which loads and saves the preferences, sets the colour scheme and feeds `PaletteProvider` and `M3Host`. Move `SQLiteProvider` to the root in `_layout.tsx`.
4. Settings screen: the Appearance group and `ColorSwatches`.
