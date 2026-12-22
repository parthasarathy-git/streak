import { Host, isDynamicColorAvailable, useMaterialColors, type HostProps, type MaterialColors } from '@expo/ui/jetpack-compose';
import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, Text, useColorScheme, type TextProps, type TextStyle } from 'react-native';

/**
 * Colours: Material You. On Android 12+ the palette comes from the phone's wallpaper;
 * older phones get a palette generated from this marker-ember seed instead.
 */
export const SEED_COLOR = '#C4501C';
const seedColor = isDynamicColorAvailable ? undefined : SEED_COLOR;

export type Palette = MaterialColors;

const PaletteContext = createContext<Palette | null>(null);

/** Reads the palette from native code once per render of the app root, not in every component. */
export function PaletteProvider({ children }: { children: ReactNode }) {
  const colorScheme = useColorScheme() ?? undefined;
  const palette = useMaterialColors({ colorScheme, seedColor });
  return <PaletteContext.Provider value={palette}>{children}</PaletteContext.Provider>;
}

export function usePalette(): Palette {
  const palette = useContext(PaletteContext);
  if (!palette) throw new Error('usePalette must be used inside <PaletteProvider>');
  return palette;
}

/** Host for native Jetpack Compose views, themed with the same palette as the RN views. */
export function M3Host(props: HostProps) {
  const colorScheme = useColorScheme() ?? undefined;
  return <Host colorScheme={colorScheme} seedColor={seedColor} {...props} />;
}

/** Material 3 type scale (Roboto, the Android system font). */
export const type = StyleSheet.create({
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

export function M3Text({ variant, color, style, ...rest }: TextProps & { variant: TypeRole; color: string }) {
  return <Text style={[type[variant], { color }, style]} {...rest} />;
}

/** Shape scale (dp). Material 3 Expressive leans on large, soft corners. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 28, full: 999 } as const;
