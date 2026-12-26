import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { WidgetConfigurationScreenProps } from 'react-native-android-widget';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { GroupedList, ListRow } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import { getWidgetHabitId, listHabits, migrateDbIfNeeded, setWidgetHabitId, type StoredHabit } from '@/lib/db';
import { targetLabel } from '@/lib/format';
import { AppearanceProvider, M3Text, usePalette } from '@/theme/m3';

import { drawWidget, loadWidgetData } from './render';

/**
 * Android opens this when a One habit widget is added, or held and edited. It's a separate window
 * from the app, so it sets up its own database and theme and can't use the router.
 */
export function ConfigureWidget(props: WidgetConfigurationScreenProps) {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="streak.db" onInit={migrateDbIfNeeded}>
        <AppearanceProvider>
          <ChooseHabit {...props} />
        </AppearanceProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

function ChooseHabit({ widgetInfo, renderWidget, setResult }: WidgetConfigurationScreenProps) {
  const db = useSQLiteContext();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const [habits, setHabits] = useState<StoredHabit[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    listHabits(db).then(setHabits);
    getWidgetHabitId(db, widgetInfo.widgetId).then(setChosen);
  }, [db, widgetInfo.widgetId]);

  const choose = async (id: string) => {
    setChosen(id);
    await setWidgetHabitId(db, widgetInfo.widgetId, id);
    renderWidget(await drawWidget(await loadWidgetData(db), widgetInfo));
    // Tells Android to place the widget. Leaving with Back instead cancels it.
    setResult('ok');
  };

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
        <M3Text variant="headlineMedium" color={c.onSurface} style={styles.title} accessibilityRole="header">
          Which habit?
        </M3Text>
        {habits && habits.length === 0 && (
          <M3Text variant="bodyLarge" color={c.onSurfaceVariant} style={styles.title}>
            There are no habits yet. Add one in Streak, then add this widget again.
          </M3Text>
        )}
        {habits && habits.length > 0 && (
          <GroupedList>
            {habits.map((h) => (
              <ListRow
                key={h.id}
                title={h.name}
                supporting={targetLabel(h)}
                onPress={() => choose(h.id)}
                trailing={chosen === h.id ? <Icon name="check" color={c.primary} /> : undefined}
              />
            ))}
          </GroupedList>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },
  title: { paddingHorizontal: 8 },
});
