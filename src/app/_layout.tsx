import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { ReminderBridge } from '@/components/reminder-bridge';
import { SplashOverlay } from '@/components/splash-overlay';
import { UpdateBridge } from '@/components/update-bridge';
import { useWelcome, WelcomeGate } from '@/components/welcome-gate';
import { listHabits, migrateDbIfNeeded } from '@/lib/db';
import { DOTS_FONT } from '@/theme/dots';
import { AppearanceProvider, useIsDots, usePalette } from '@/theme/m3';

SplashScreen.preventAutoHideAsync();

// A widget can open a habit directly. This puts the tabs underneath it, so Back leads somewhere.
export const unstable_settings = { anchor: '(tabs)' };

async function initDb(db: SQLiteDatabase) {
  await migrateDbIfNeeded(db);
  if (__DEV__) {
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const habits = await listHabits(db, { includeArchived: true });
    console.log(`[db] streak.db ready: schema v${version?.user_version}, ${habits.length} habit(s)`);
  }
}

export default function RootLayout() {
  // The database opens first (native splash still up), then the saved appearance loads, then the app.
  return (
    <SQLiteProvider databaseName="streak.db" onInit={initDb}>
      <AppearanceProvider>
        <WelcomeGate>
          <App />
        </WelcomeGate>
      </AppearanceProvider>
    </SQLiteProvider>
  );
}

function App() {
  const scheme = useColorScheme();
  const c = usePalette();
  const dots = useIsDots();
  const { welcoming } = useWelcome();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  // Android draws a window behind every screen, white unless told otherwise. During a screen
  // transition it shows through for a frame or two: the "white flash". Paint it the app's surface.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.surface);
  }, [c.surface]);

  // Navigation chrome (headers, screen backgrounds) uses the same palette.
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
    <ThemeProvider value={theme}>
      <StatusBar style="auto" />
      <SplashOverlay />
      {/* Nothing runs in the background until the welcome has asked about it. */}
      {!welcoming && <ReminderBridge />}
      {!welcoming && <UpdateBridge />}
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTitleStyle: dots ? { fontFamily: DOTS_FONT, fontSize: 24 } : undefined,
          // Every screen is opaque surface from its first frame, so nothing behind it shows.
          contentStyle: { backgroundColor: c.surface },
          // A push that slides over while the screen below eases back a little. Android's own
          // default fades and zooms, which is what let the window flash through.
          animation: 'ios_from_right',
        }}>
        <Stack.Protected guard={welcoming} redirectTo="(tabs)">
          <Stack.Screen name="welcome" options={{ headerShown: false, title: 'Welcome' }} />
        </Stack.Protected>
        <Stack.Protected guard={!welcoming} redirectTo="welcome">
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Streak' }} />
          <Stack.Screen name="new-habit" options={{ title: '', presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="task" options={{ title: '', presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="habit/[id]" options={{ title: '' }} />
          <Stack.Screen name="archived" options={{ title: 'Archived' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="changelog" options={{ title: "What's new" }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
