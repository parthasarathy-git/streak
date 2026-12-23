import { Text as ComposeText, SegmentedButton, SingleChoiceSegmentedButtonRow, Switch } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ColorSwatches } from '@/components/color-swatches';
import { GroupedList, ListRow } from '@/components/grouped-list';
import { Icon } from '@/components/icons';
import { ReminderRow } from '@/components/reminder-row';
import { appVersionLabel, ISSUES_URL, REPO_URL } from '@/lib/app-info';
import { getSettings, updateSettings, type Settings, type ThemeMode } from '@/lib/db';
import { requestReminderSync } from '@/lib/notifications';
import { checkNow, installUpdate, useUpdateState } from '@/lib/update-store';
import { isDynamicColorAvailable, M3Host, M3Text, useAppearance, usePalette } from '@/theme/m3';

const THEME_MODES: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<Settings | null>(null);
  const { prefs, setPrefs } = useAppearance();
  const showPresets = !isDynamicColorAvailable || !prefs.wallpaperColors;
  const { available } = useUpdateState();
  const [checkResult, setCheckResult] = useState<'checking' | 'up-to-date' | 'failed' | null>(null);

  const runCheck = async () => {
    setCheckResult('checking');
    const result = await checkNow(db);
    setCheckResult(result === 'available' ? null : result);
  };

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
            <GroupedList title="Appearance">
              <ListRow
                title="Theme"
                below={
                  <M3Host matchContents={{ vertical: true }} style={styles.segments}>
                    <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
                      {THEME_MODES.map(({ mode, label }) => (
                        <SegmentedButton key={mode} selected={prefs.themeMode === mode} onClick={() => setPrefs({ themeMode: mode })}>
                          <SegmentedButton.Label>
                            <ComposeText>{label}</ComposeText>
                          </SegmentedButton.Label>
                        </SegmentedButton>
                      ))}
                    </SingleChoiceSegmentedButtonRow>
                  </M3Host>
                }
              />
              <ListRow
                title="Pure black"
                supporting="Black background in dark mode, for AMOLED screens"
                wrapSupporting
                onPress={() => setPrefs({ pureBlack: !prefs.pureBlack })}
                trailing={
                  <M3Host matchContents>
                    <Switch value={prefs.pureBlack} onCheckedChange={(v) => setPrefs({ pureBlack: v })} />
                  </M3Host>
                }
              />
              {isDynamicColorAvailable && (
                <ListRow
                  title="Wallpaper colours"
                  supporting="Match the colours of your wallpaper"
                  wrapSupporting
                  onPress={() => setPrefs({ wallpaperColors: !prefs.wallpaperColors })}
                  trailing={
                    <M3Host matchContents>
                      <Switch value={prefs.wallpaperColors} onCheckedChange={(v) => setPrefs({ wallpaperColors: v })} />
                    </M3Host>
                  }
                />
              )}
              {showPresets && (
                <ListRow
                  title="Colour"
                  below={<ColorSwatches selected={prefs.colorPreset} onSelect={(id) => setPrefs({ colorPreset: id })} />}
                />
              )}
            </GroupedList>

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

            <GroupedList title="Updates">
              <ListRow
                title="Check automatically"
                supporting="Once a day, from GitHub Releases"
                onPress={() => change({ updateChecks: !settings.updateChecks })}
                trailing={
                  <M3Host matchContents>
                    <Switch value={settings.updateChecks} onCheckedChange={(v) => change({ updateChecks: v })} />
                  </M3Host>
                }
              />
              {available ? (
                <ListRow title={`Streak ${available.version} is available`} supporting="Tap to update" onPress={() => installUpdate()} />
              ) : (
                <ListRow
                  title="Check now"
                  supporting={
                    checkResult === 'checking'
                      ? 'Checking…'
                      : checkResult === 'up-to-date'
                        ? "You're up to date"
                        : checkResult === 'failed'
                          ? "Couldn't check for updates"
                          : undefined
                  }
                  onPress={checkResult === 'checking' ? undefined : runCheck}
                />
              )}
            </GroupedList>

            <GroupedList title="About">
              <ListRow
                title="What's new"
                supporting="Changes in each version"
                onPress={() => router.push('/changelog')}
                trailing={<Icon name="chevronRight" color={c.onSurfaceVariant} />}
              />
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
              <M3Text variant="titleMedium" color={c.onSurface}>
                Streak
              </M3Text>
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
  segments: { marginTop: 12 },
  about: { alignItems: 'center', gap: 4, marginTop: 24 },
  logo: { width: 64, height: 64, borderRadius: 16, marginBottom: 8 },
  version: { fontVariant: ['tabular-nums'] },
});
