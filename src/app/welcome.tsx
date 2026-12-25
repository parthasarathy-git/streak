import { Switch } from '@expo/ui/jetpack-compose';
import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckButton } from '@/components/check-button';
import { GroupedList, ListRow } from '@/components/grouped-list';
import { Icon, type IconName } from '@/components/icons';
import { MorphingCookie } from '@/components/morphing-cookie';
import { ReminderRow } from '@/components/reminder-row';
import { StylePicker, ThemePicker } from '@/components/style-picker';
import { useWelcome } from '@/components/welcome-gate';
import { getSettings, updateSettings, type Settings } from '@/lib/db';
import { requestReminderSync } from '@/lib/notifications';
import { M3Host, M3Text, radius, usePalette } from '@/theme/m3';

const LINK = 36;
const STEPS = 3;

/** First run only: what Streak is, how it should look, and the reminder. Everything can be changed later in Settings. */
export default function WelcomeScreen() {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { finish } = useWelcome();
  const [step, setStep] = useState(0);
  const last = step === STEPS - 1;

  // Android's back button goes to the previous step; on the first it leaves the app as usual.
  useEffect(() => {
    if (step === 0) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(step - 1);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  return (
    <View style={[styles.container, { backgroundColor: c.surface }]}>
      <Animated.View key={step} entering={FadeIn.duration(200)} style={styles.container}>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 48 }]}>
          {step === 0 ? <Intro /> : step === 1 ? <Look /> : <Reminders />}
        </ScrollView>
      </Animated.View>

      <View style={[styles.bar, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.steps} accessible accessibilityLabel={`Step ${step + 1} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={[styles.step, { backgroundColor: i === step ? c.primary : c.surfaceContainerHighest }]} />
          ))}
        </View>
        {step > 0 && (
          <Pressable
            onPress={() => setStep(step - 1)}
            accessibilityRole="button"
            android_ripple={{ color: c.onSurface, foreground: true }}
            style={styles.button}>
            <M3Text variant="labelLarge" color={c.onSurface} style={styles.buttonLabel}>
              Back
            </M3Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => (last ? finish() : setStep(step + 1))}
          accessibilityRole="button"
          android_ripple={{ color: c.onPrimary, foreground: true }}
          style={[styles.button, { backgroundColor: c.primary }]}>
          <M3Text variant="labelLarge" color={c.onPrimary} style={styles.buttonLabel}>
            {last ? 'Start' : 'Next'}
          </M3Text>
        </Pressable>
      </View>
    </View>
  );
}

function Heading({ title, children }: { title: string; children: string }) {
  const c = usePalette();
  return (
    <View style={styles.heading}>
      <M3Text variant="displaySmall" color={c.onSurface} accessibilityRole="header">
        {title}
      </M3Text>
      <M3Text variant="bodyLarge" color={c.onSurfaceVariant}>
        {children}
      </M3Text>
    </View>
  );
}

/** The whole idea in one gesture: six days done, and today's link to tap. */
function Intro() {
  const c = usePalette();
  const [done, setDone] = useState(false);
  return (
    <>
      <Heading title="Welcome to Streak">A habit tracker that keeps your chain unbroken.</Heading>

      <View style={[styles.card, { backgroundColor: c.surfaceContainer }]}>
        <View style={styles.chain}>
          {Array.from({ length: 6 }, (_, i) => (
            <MorphingCookie key={i} done size={LINK} from={c.surfaceContainerHighest} to={c.primary} />
          ))}
          <CheckButton
            size={LINK}
            done={done}
            label={done ? 'Today is checked in. Tap to remove' : 'Try it: check in for today'}
            onPress={() => {
              Haptics.performAndroidHapticsAsync(done ? Haptics.AndroidHaptics.Virtual_Key : Haptics.AndroidHaptics.Confirm);
              setDone(!done);
            }}
          />
        </View>
        <M3Text variant="bodyMedium" color={c.onSurfaceVariant} accessibilityLiveRegion="polite">
          {done ? '7 days in a row. That is all there is to it' : 'Six days done. Tap the last one to check in today'}
        </M3Text>
      </View>

      <View style={styles.points}>
        <Point icon="add" title="Build">
          Check in every day, or a few times a week.
        </Point>
        <Point icon="remove" title="Quit">
          A clock counts your clean time. A slip restarts it, but your best run stays.
        </Point>
        <Point icon="lock" title="Only on this phone">
          No account and no tracking. Your habits never leave it.
        </Point>
      </View>
    </>
  );
}

function Point({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  const c = usePalette();
  return (
    <View style={styles.point}>
      <View style={[styles.pointIcon, { backgroundColor: c.secondaryContainer }]}>
        <Icon name={icon} size={20} color={c.onSecondaryContainer} />
      </View>
      <View style={styles.pointText}>
        <M3Text variant="titleMedium" color={c.onSurface}>
          {title}
        </M3Text>
        <M3Text variant="bodyMedium" color={c.onSurfaceVariant}>
          {children}
        </M3Text>
      </View>
    </View>
  );
}

function Look() {
  return (
    <>
      <Heading title="Pick a look">You can change it any time in Settings.</Heading>
      <GroupedList>
        <ListRow title="Style" below={<StylePicker />} />
        <ListRow title="Theme" below={<ThemePicker />} />
      </GroupedList>
    </>
  );
}

function Reminders() {
  const db = useSQLiteContext();
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    getSettings(db).then(setSettings);
  }, [db]);

  const change = async (patch: Partial<Settings>) => {
    await updateSettings(db, patch);
    setSettings(await getSettings(db));
    requestReminderSync(db);
  };

  return (
    <>
      <Heading title="Stay on track">Both are optional, and both are in Settings later.</Heading>
      {settings && (
        <GroupedList>
          <ReminderRow
            title="Daily reminder"
            minutes={settings.dailyReminderMinutes}
            offLabel="Only when something is left to do"
            onLabel={(time) => `${time}, if anything is left`}
            onChange={(m) => change({ dailyReminderMinutes: m })}
          />
          <ListRow
            title="Check for updates"
            supporting="Once a day, from GitHub. Nothing about you is sent"
            wrapSupporting
            onPress={() => change({ updateChecks: !settings.updateChecks })}
            trailing={
              <M3Host matchContents>
                <Switch value={settings.updateChecks} onCheckedChange={(v) => change({ updateChecks: v })} />
              </M3Host>
            }
          />
        </GroupedList>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 32 },
  heading: { gap: 8, paddingHorizontal: 8 },
  card: { borderRadius: radius.xl, padding: 20, gap: 16 },
  chain: { flexDirection: 'row', justifyContent: 'space-between' },
  points: { gap: 20, paddingHorizontal: 8 },
  point: { flexDirection: 'row', gap: 16 },
  pointIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pointText: { flex: 1, gap: 2 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingTop: 12 },
  steps: { flex: 1, flexDirection: 'row', gap: 8 },
  step: { width: 8, height: 8, borderRadius: 4 },
  button: { height: 48, minWidth: 96, paddingHorizontal: 24, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  buttonLabel: { fontSize: 16 },
});
