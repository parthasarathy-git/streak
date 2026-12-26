import { Doto_900Black } from '@expo-google-fonts/doto/900Black';
import { Host, isDynamicColorAvailable, useMaterialColors, type HostProps, type MaterialColors } from '@expo/ui/jetpack-compose';
import * as Font from 'expo-font';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Appearance, StyleSheet, Text, useColorScheme, type TextProps, type TextStyle } from 'react-native';

import { getSettings, updateSettings, type AppStyle, type Settings, type ThemeMode } from '@/lib/db';
import { DOTS_FONT, DOTS_PALETTE } from '@/theme/dots';
import { PURE_BLACK, themeSeed } from '@/theme/presets';
import { requestWidgetRefresh } from '@/widgets/refresh';

export { isDynamicColorAvailable };

export type Palette = MaterialColors;

/** The appearance choices from Settings. */
export type AppearancePrefs = Pick<Settings, 'appStyle' | 'themeMode' | 'pureBlack' | 'wallpaperColors' | 'colorPreset'>;

type AppearanceValue = {
  prefs: AppearancePrefs;
  setPrefs: (patch: Partial<AppearancePrefs>) => void;
};

const AppearanceContext = createContext<AppearanceValue | null>(null);
const PaletteContext = createContext<Palette | null>(null);

/**
 * Forces light or dark for the whole app, native views included, or follows the phone.
 * Every useColorScheme() then returns the chosen scheme.
 */
function applyThemeMode(mode: ThemeMode) {
  Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
}

/**
 * Loads the saved appearance before rendering anything, so the first frame already has the
 * right colours (the splash screen covers the wait). Must sit inside SQLiteProvider.
 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [prefs, setPrefsState] = useState<AppearancePrefs | null>(null);

  useEffect(() => {
    // The dot font ships inside the app, so this is quick. Without it, titles fall back to the system font.
    const font = Font.loadAsync({ [DOTS_FONT]: Doto_900Black }).catch((e) => console.warn('[appearance] font failed', e));
    Promise.all([getSettings(db), font]).then(([{ appStyle, themeMode, pureBlack, wallpaperColors, colorPreset }]) => {
      applyThemeMode(themeMode);
      setPrefsState({ appStyle, themeMode, pureBlack, wallpaperColors, colorPreset });
    });
  }, [db]);

  if (!prefs) return null;

  const setPrefs = (patch: Partial<AppearancePrefs>) => {
    if (patch.themeMode) applyThemeMode(patch.themeMode);
    setPrefsState({ ...prefs, ...patch });
    updateSettings(db, patch)
      .then(() => requestWidgetRefresh(db))
      .catch((e) => console.warn('[appearance] save failed', e));
  };

  return (
    <AppearanceContext.Provider value={{ prefs, setPrefs }}>
      <PaletteProvider>{children}</PaletteProvider>
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceValue {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside <AppearanceProvider>');
  return value;
}

/** True in the Dot matrix style, for the few places that draw something different, not just recoloured. */
export function useIsDots(): boolean {
  return useAppearance().prefs.appStyle === 'dots';
}

/** What both React Native views and native Compose views need to draw the same palette. */
function useThemeInputs(style?: AppStyle) {
  const { prefs } = useAppearance();
  const appStyle = style ?? prefs.appStyle;
  const colorScheme = useColorScheme() ?? undefined;
  const seedColor = themeSeed(prefs, isDynamicColorAvailable);
  const dark = colorScheme === 'dark';
  const colorOverrides = appStyle === 'dots' ? DOTS_PALETTE[dark ? 'dark' : 'light'] : prefs.pureBlack && dark ? PURE_BLACK : undefined;
  return { colorScheme, seedColor, colorOverrides };
}

/** The palette a style has with the current settings, whether or not it's the one in use. */
export function useStylePalette(style?: AppStyle): Palette {
  const { colorScheme, seedColor, colorOverrides } = useThemeInputs(style);
  const base = useMaterialColors({ colorScheme, seedColor });
  return colorOverrides ? { ...base, ...colorOverrides } : base;
}

/** Reads the palette from native code once per render of the app root, not in every component. */
function PaletteProvider({ children }: { children: ReactNode }) {
  const palette = useStylePalette();
  return <PaletteContext.Provider value={palette}>{children}</PaletteContext.Provider>;
}

export function usePalette(): Palette {
  const palette = useContext(PaletteContext);
  if (!palette) throw new Error('usePalette must be used inside <PaletteProvider>');
  return palette;
}

/** Host for native Jetpack Compose views, themed with the same palette as the RN views. */
export function M3Host(props: HostProps) {
  const { colorScheme, seedColor, colorOverrides } = useThemeInputs();
  return <Host colorScheme={colorScheme} seedColor={seedColor} colorOverrides={colorOverrides} {...props} />;
}

/** Material 3 type scale (Roboto, the Android system font). */
const type = StyleSheet.create({
  displayLarge: { fontSize: 57, lineHeight: 64, fontWeight: '500', fontVariant: ['tabular-nums'] },
  displayMedium: { fontSize: 45, lineHeight: 52, fontWeight: '500', fontVariant: ['tabular-nums'] },
  displaySmall: { fontSize: 36, lineHeight: 44, fontWeight: '500' },
  headlineMedium: { fontSize: 28, lineHeight: 36, fontWeight: '400' },
  headlineSmall: { fontSize: 24, lineHeight: 32, fontWeight: '400' },
  titleLarge: { fontSize: 22, lineHeight: 28, fontWeight: '400' },
  titleMedium: { fontSize: 16, lineHeight: 24, fontWeight: '500', letterSpacing: 0.15 },
  titleSmall: { fontSize: 14, lineHeight: 20, fontWeight: '500', letterSpacing: 0.1 },
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  bodySmall: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0.2 },
  labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '500', letterSpacing: 0.1 },
  labelMedium: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.3 },
  labelSmall: { fontSize: 11, lineHeight: 16, fontWeight: '500', letterSpacing: 0.4 },
}) satisfies Record<string, TextStyle>;

export type TypeRole = keyof typeof type;

/** The Dot matrix style sets titles and figures in the dot font. Smaller text stays Roboto: dots that small can't be read. */
const dotted = (role: TextStyle): TextStyle => ({
  ...role,
  fontFamily: DOTS_FONT,
  fontWeight: 'normal',
  letterSpacing: -0.03 * (role.fontSize ?? 0),
});
const dotsType: Record<TypeRole, TextStyle> = {
  ...type,
  displayLarge: dotted(type.displayLarge),
  displayMedium: dotted(type.displayMedium),
  displaySmall: dotted(type.displaySmall),
  headlineMedium: dotted(type.headlineMedium),
  headlineSmall: dotted(type.headlineSmall),
  titleLarge: dotted(type.titleLarge),
};

export function typeFor(style: AppStyle): Record<TypeRole, TextStyle> {
  return style === 'dots' ? dotsType : type;
}

/** The type scale for the current style. */
export function useType(): Record<TypeRole, TextStyle> {
  return typeFor(useAppearance().prefs.appStyle);
}

export function M3Text({ variant, color, style, ...rest }: TextProps & { variant: TypeRole; color: string }) {
  const scale = useType();
  return <Text style={[scale[variant], { color }, style]} {...rest} />;
}

/** Shape scale (dp). Material 3 Expressive leans on large, soft corners. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 28, full: 999 } as const;
