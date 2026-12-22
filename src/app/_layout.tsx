import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { listHabits, migrateDbIfNeeded } from '@/lib/db';

SplashScreen.preventAutoHideAsync();

async function initDb(db: SQLiteDatabase) {
  await migrateDbIfNeeded(db);
  if (__DEV__) {
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const habits = await listHabits(db, { includeArchived: true });
    console.log(`[db] streak.db ready: schema v${version?.user_version}, ${habits.length} habit(s)`);
  }
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <SQLiteProvider databaseName="streak.db" onInit={initDb}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay />
        <AppTabs />
      </ThemeProvider>
    </SQLiteProvider>
  );
}
