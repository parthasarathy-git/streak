import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { listHabits, migrateDbIfNeeded } from '@/lib/db';
import { PaletteProvider, usePalette } from '@/theme/m3';

SplashScreen.preventAutoHideAsync();

async function initDb(db: SQLiteDatabase) {
  await migrateDbIfNeeded(db);
  if (__DEV__) {
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const habits = await listHabits(db, { includeArchived: true });
    console.log(`[db] streak.db ready: schema v${version?.user_version}, ${habits.length} habit(s)`);
  }
}

export default function RootLayout() {
  return (
    <PaletteProvider>
      <App />
    </PaletteProvider>
  );
}

function App() {
  const scheme = useColorScheme();
  const c = usePalette();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  // Navigation chrome (headers, screen backgrounds) uses the same Material You palette.
  const theme: Theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.surface,
      card: c.surface,
      text: c.onSurface,
      border: c.outlineVariant,
      notification: c.error,
    },
  };

  return (
    <SQLiteProvider databaseName="streak.db" onInit={initDb}>
      <ThemeProvider value={theme}>
        <StatusBar style="auto" />
        <AnimatedSplashOverlay />
        <Stack screenOptions={{ headerShadowVisible: false }}>
          <Stack.Screen name="index" options={{ headerShown: false, title: 'Habits' }} />
          <Stack.Screen name="new-habit" options={{ title: '', presentation: 'modal' }} />
          <Stack.Screen name="habit/[id]" options={{ title: '' }} />
          <Stack.Screen name="archived" options={{ title: 'Archived' }} />
        </Stack>
      </ThemeProvider>
    </SQLiteProvider>
  );
}
