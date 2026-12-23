import { Switch } from '@expo/ui/jetpack-compose';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Image } from 'expo-image';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GroupedList, ListRow } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import { ReminderRow } from '@/components/reminder-row';
import { appVersionLabel, ISSUES_URL, REPO_URL } from '@/lib/app-info';
import { getSettings, updateSettings, type Settings } from '@/lib/db';
import { requestReminderSync } from '@/lib/notifications';
import { M3Host, M3Text, usePalette } from '@/theme/m3';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<Settings | null>(null);

  useFocusEffect(
    useCallback(() => {
      getSettings(db).then(setSettings);
    }, [db]),
  );

  const change = async (patch: Partial<Settings>) => {
    await updateSettings(db, patch);
    setSettings(await getSettings(db));
    requestReminderSync(db);
  };

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {settings && (
          <>
            <GroupedList title="Reminders">
              <ReminderRow
                title="Daily reminder"
                minutes={settings.dailyReminderMinutes}
                onLabel={(time) => `${time}, if anything is left`}
                onChange={(m) => change({ dailyReminderMinutes: m })}
              />
              <ListRow
                title="Show habit names"
                supporting="In reminder notifications"
                onPress={() => change({ showNames: !settings.showNames })}
                trailing={
                  <M3Host matchContents>
                    <Switch value={settings.showNames} onCheckedChange={(v) => change({ showNames: v })} />
                  </M3Host>
                }
              />
            </GroupedList>
            <M3Text variant="bodySmall" color={c.onSurfaceVariant} style={styles.note}>
              Each habit can also have its own reminder. Open a habit and look under Manage.
            </M3Text>

            <GroupedList title="About">
              <ListRow
                title="Source code"
                supporting="github.com/parxtaa/streak"
                onPress={() => Linking.openURL(REPO_URL)}
                trailing={<Icon name="openInNew" size={20} color={c.onSurfaceVariant} />}
              />
              <ListRow
                title="Report a problem"
                supporting="Open an issue on GitHub"
                onPress={() => Linking.openURL(ISSUES_URL)}
                trailing={<Icon name="openInNew" size={20} color={c.onSurfaceVariant} />}
              />
            </GroupedList>

            <View style={styles.about} accessible accessibilityLabel={`Streak, version ${appVersionLabel()}`}>
              <Image source={require('@/assets/images/icon.png')} style={styles.logo} />
              <M3Text variant="titleMedium" color={c.onSurface}>Streak</M3Text>
              <M3Text variant="bodySmall" color={c.onSurfaceVariant} style={styles.version}>
                Version {appVersionLabel()}
              </M3Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 8 },
  note: { paddingHorizontal: 16 },
  about: { alignItems: 'center', gap: 4, marginTop: 24 },
  logo: { width: 64, height: 64, borderRadius: 16, marginBottom: 8 },
  version: { fontVariant: ['tabular-nums'] },
});
