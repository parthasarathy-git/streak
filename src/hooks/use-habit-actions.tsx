import {
  AlertDialog,
  Column,
  DatePickerDialog,
  SnackbarHost,
  Text as ComposeText,
  TextButton,
  TimePickerDialog,
  type SnackbarHostRef,
} from '@expo/ui/jetpack-compose';
import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import {
  deleteEvent,
  listEvents,
  logCheckIn,
  logSlip,
  removeCheckIns,
  restoreEvents,
  type LogResult,
  type StoredBuildHabit,
  type StoredQuitHabit,
} from '@/lib/db';
import { formatElapsed } from '@/lib/format';
import { combineDateAndTime, localDateToPickerValue, pickerValueToLocalDate } from '@/lib/habit-form';
import { isMilestone } from '@/lib/progress';
import { buildStats, captureMoment, type HabitEvent, type LocalDate } from '@/lib/streak';
import { M3Host } from '@/theme/m3';

type Dialog =
  | { kind: 'backdate'; habit: StoredBuildHabit; date: LocalDate }
  | { kind: 'uncheck'; habit: StoredBuildHabit; date: LocalDate }
  | { kind: 'slip'; habit: StoredQuitHabit; currentMs: number }
  | { kind: 'slip-date'; habit: StoredQuitHabit; initial: number }
  | { kind: 'slip-time'; habit: StoredQuitHabit; initial: number; date: LocalDate };

export const dayName = (date: LocalDate) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
};

function failureMessage(result: Extract<LogResult, { ok: false }>): string {
  switch (result.reason) {
    case 'too-old':
      return 'You can only fill in the last 7 days';
    case 'future':
      return "That's in the future";
    case 'before-start':
      return "That's before you started this habit";
    default:
      return "Couldn't save that";
  }
}

/**
 * Check-ins and slips, with their confirm dialogs and the Undo snackbar.
 * Render `overlay` once at the end of the screen; `snackbarBottom` is its distance from the bottom edge.
 */
export function useHabitActions({ reload, snackbarBottom }: { reload: () => Promise<void>; snackbarBottom: number }) {
  const db = useSQLiteContext();
  const snackbar = useRef<SnackbarHostRef>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const tell = (message: string) => snackbar.current?.showSnackbar({ message, duration: 'short' });

  /** Snackbar with Undo; if tapped, delete the events again. */
  const offerUndo = async (message: string, eventIds: string[]) => {
    const result = await snackbar.current?.showSnackbar({ message, actionLabel: 'Undo', duration: 'long' });
    if (result === 'actionPerformed') {
      for (const id of eventIds) await deleteEvent(db, id);
      await reload();
    }
  };

  const doCheckIn = async (habit: StoredBuildHabit, date: LocalDate) => {
    const result = await logCheckIn(db, habit.id, captureMoment(), date);
    if (!result.ok) return tell(failureMessage(result));
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
    await reload();
    const when = date === captureMoment().localDate ? 'today' : `for ${dayName(date)}`;
    const streak = habit.target.kind === 'daily' ? await currentStreak(habit) : 0;
    offerUndo(
      isMilestone(streak) ? `${habit.name}: ${streak} days. Milestone reached` : `${habit.name}: checked in ${when}`,
      [result.event.id],
    );
  };

  /** The daily streak as it stands now, straight from the events (week start doesn't matter for daily). */
  const currentStreak = async (habit: StoredBuildHabit) =>
    buildStats(habit, await listEvents(db, habit.id), captureMoment(), { weekStartsOn: 1 }).current;

  const doUncheck = async (habit: StoredBuildHabit, date: LocalDate) => {
    const removed = await removeCheckIns(db, habit.id, date);
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key);
    await reload();
    const when = date === captureMoment().localDate ? '' : ` for ${dayName(date)}`;
    // Not awaited: the uncheck is finished once the data has reloaded; Undo is extra.
    snackbar.current
      ?.showSnackbar({ message: `${habit.name}: check-in removed${when}`, actionLabel: 'Undo', duration: 'long' })
      .then(async (result) => {
        if (result !== 'actionPerformed') return;
        await restoreEvents(db, removed);
        await reload();
      });
  };

  /**
   * Tap a day: checks it in, or unchecks it if it's already done. Today happens at once
   * (with Undo); a past day asks first. Resolves once the change is saved and reloaded.
   */
  const toggleDay = async (habit: StoredBuildHabit, events: HabitEvent[], date: LocalDate): Promise<void> => {
    const done = events.some((e) => e.kind === 'checkin' && e.localDate === date);
    const isToday = date === captureMoment().localDate;
    if (done) return isToday ? doUncheck(habit, date) : setDialog({ kind: 'uncheck', habit, date });
    if (!isToday) return setDialog({ kind: 'backdate', habit, date });
    await doCheckIn(habit, date);
  };

  const doSlip = async (habit: StoredQuitHabit, atUtc?: number) => {
    setDialog(null);
    const result = await logSlip(db, habit.id, captureMoment(), atUtc);
    if (!result.ok) return tell(failureMessage(result));
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
    await reload();
    offerUndo(`${habit.name}: slip logged`, [result.event.id]);
  };

  /** Asks to confirm a slip (now, or earlier via date and time pickers). */
  const slip = (habit: StoredQuitHabit, currentMs: number) => setDialog({ kind: 'slip', habit, currentMs });

  const close = () => setDialog(null);

  const overlay = (
    <>
      <M3Host matchContents={{ vertical: true }} pointerEvents="box-none" style={[styles.snackbar, { bottom: snackbarBottom }]}>
        <SnackbarHost ref={snackbar} />
      </M3Host>

      {dialog?.kind === 'backdate' && (
        <M3Host matchContents>
          <AlertDialog onDismissRequest={close}>
            <AlertDialog.Title>
              <ComposeText>{`Check in for ${dayName(dialog.date)}?`}</ComposeText>
            </AlertDialog.Title>
            <AlertDialog.Text>
              <ComposeText>{`Counts toward ${dialog.habit.name}. You can fill in days up to a week back.`}</ComposeText>
            </AlertDialog.Text>
            <AlertDialog.ConfirmButton>
              <TextButton
                onClick={() => {
                  close();
                  doCheckIn(dialog.habit, dialog.date);
                }}>
                <ComposeText>Check in</ComposeText>
              </TextButton>
            </AlertDialog.ConfirmButton>
            <AlertDialog.DismissButton>
              <TextButton onClick={close}>
                <ComposeText>Cancel</ComposeText>
              </TextButton>
            </AlertDialog.DismissButton>
          </AlertDialog>
        </M3Host>
      )}

      {dialog?.kind === 'uncheck' && (
        <M3Host matchContents>
          <AlertDialog onDismissRequest={close}>
            <AlertDialog.Title>
              <ComposeText>{`Remove check-in for ${dayName(dialog.date)}?`}</ComposeText>
            </AlertDialog.Title>
            <AlertDialog.Text>
              <ComposeText>{`${dialog.habit.name} will count that day as missed.`}</ComposeText>
            </AlertDialog.Text>
            <AlertDialog.ConfirmButton>
              <TextButton
                onClick={() => {
                  close();
                  doUncheck(dialog.habit, dialog.date);
                }}>
                <ComposeText>Remove</ComposeText>
              </TextButton>
            </AlertDialog.ConfirmButton>
            <AlertDialog.DismissButton>
              <TextButton onClick={close}>
                <ComposeText>Cancel</ComposeText>
              </TextButton>
            </AlertDialog.DismissButton>
          </AlertDialog>
        </M3Host>
      )}

      {dialog?.kind === 'slip' && (
        <M3Host matchContents>
          <AlertDialog onDismissRequest={close}>
            <AlertDialog.Title>
              <ComposeText>Log a slip</ComposeText>
            </AlertDialog.Title>
            <AlertDialog.Text>
              <Column>
                <ComposeText>
                  {`Your current run of ${formatElapsed(dialog.currentMs)} ends now. Your best run and total clean days stay.`}
                </ComposeText>
                <TextButton onClick={() => setDialog({ kind: 'slip-date', habit: dialog.habit, initial: Date.now() })}>
                  <ComposeText>It happened earlier</ComposeText>
                </TextButton>
              </Column>
            </AlertDialog.Text>
            <AlertDialog.ConfirmButton>
              <TextButton onClick={() => doSlip(dialog.habit)}>
                <ComposeText>Log slip</ComposeText>
              </TextButton>
            </AlertDialog.ConfirmButton>
            <AlertDialog.DismissButton>
              <TextButton onClick={close}>
                <ComposeText>Cancel</ComposeText>
              </TextButton>
            </AlertDialog.DismissButton>
          </AlertDialog>
        </M3Host>
      )}

      {dialog?.kind === 'slip-date' && (
        <M3Host matchContents>
          <DatePickerDialog
            initialDate={localDateToPickerValue(captureMoment(new Date(dialog.initial)).localDate)}
            confirmButtonLabel="Next"
            onDateSelected={(d) =>
              setDialog({ kind: 'slip-time', habit: dialog.habit, initial: dialog.initial, date: pickerValueToLocalDate(d) })
            }
            onDismissRequest={close}
          />
        </M3Host>
      )}

      {dialog?.kind === 'slip-time' && (
        <M3Host matchContents>
          <TimePickerDialog
            initialDate={new Date(dialog.initial).toISOString()}
            confirmButtonLabel="Log slip"
            onDateSelected={(t) => doSlip(dialog.habit, combineDateAndTime(dialog.date, t).getTime())}
            onDismissRequest={close}
          />
        </M3Host>
      )}
    </>
  );

  return { toggleDay, slip, tell, overlay };
}

const styles = StyleSheet.create({
  snackbar: { position: 'absolute', left: 0, right: 0 },
});
