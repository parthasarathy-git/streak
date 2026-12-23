import { Switch, TimePickerDialog } from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { Linking, ToastAndroid } from 'react-native';

import { ListRow } from '@/components/grouped-list';
import { formatTimeOfDay, minutesOfDay } from '@/lib/format';
import { ensureReminderPermission } from '@/lib/notifications';
import { M3Host } from '@/theme/m3';

/** 8:00 pm: late enough to catch the day's habits, early enough to still do them. */
const DEFAULT_MINUTES = 20 * 60;

/**
 * A reminder setting as a list row: a switch to turn it on or off, and the time as supporting
 * text. Turning it on asks for notification permission first, then for a time; tapping the row
 * changes the time. `minutes` is null when the reminder is off.
 */
export function ReminderRow({
  title,
  minutes,
  offLabel = 'Off',
  onLabel,
  onChange,
}: {
  title: string;
  minutes: number | null;
  offLabel?: string;
  /** Supporting text when on; defaults to the time. */
  onLabel?: (time: string) => string;
  onChange: (minutes: number | null) => void | Promise<void>;
}) {
  const [picking, setPicking] = useState(false);
  const on = minutes !== null;
  const time = on ? formatTimeOfDay(minutes) : '';

  const turnOn = async () => {
    let allowed: boolean;
    try {
      allowed = await ensureReminderPermission();
    } catch (e) {
      console.warn('[reminders] permission check failed', e);
      ToastAndroid.show("Couldn't turn on reminders. Try again.", ToastAndroid.SHORT);
      return;
    }
    if (!allowed) {
      // Android won't show the prompt again once refused, so send the user to the app's settings.
      ToastAndroid.show('Notifications are off for Streak. Turn them on in Android settings.', ToastAndroid.LONG);
      Linking.openSettings();
      return;
    }
    setPicking(true);
  };

  const initial = new Date();
  initial.setHours(Math.floor((minutes ?? DEFAULT_MINUTES) / 60), (minutes ?? DEFAULT_MINUTES) % 60, 0, 0);

  return (
    <>
      <ListRow
        title={title}
        supporting={on ? (onLabel ? onLabel(time) : time) : offLabel}
        accessibilityLabel={`${title}, ${on ? time : 'off'}. ${on ? 'Change time' : 'Turn on'}`}
        onPress={on ? () => setPicking(true) : turnOn}
        trailing={
          <M3Host matchContents>
            <Switch value={on} onCheckedChange={(v) => (v ? turnOn() : onChange(null))} />
          </M3Host>
        }
      />
      {picking && (
        <M3Host matchContents>
          <TimePickerDialog
            initialDate={initial.toISOString()}
            variant="input"
            showVariantToggle
            confirmButtonLabel="Set"
            onDateSelected={(t) => {
              setPicking(false);
              onChange(minutesOfDay(t));
            }}
            onDismissRequest={() => setPicking(false)}
          />
        </M3Host>
      )}
    </>
  );
}
