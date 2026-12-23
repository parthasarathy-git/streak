# Reminders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A daily reminder and per-habit reminders that fire only when something is still left today, configured from a new Settings screen and the habit detail screen.

**Architecture:** A pure `planReminders` decides what to schedule for the next 14 days. A thin `syncReminders` replaces every scheduled notification with that plan, and runs on app open, on return to the foreground and after every data change. Settings and per-habit times live in SQLite (migration v2).

**Tech Stack:** Expo SDK 58, expo-notifications (local only, `SchedulableTriggerInputTypes.DATE`, default `bestEffort` delivery, no exact-alarm permission), expo-sqlite, Jest.

**Spec:** `docs/superpowers/specs/2026-12-23-reminders-and-updates-design.md` (Part 1)

## Global Constraints
- Names never appear in notifications unless `show_names_in_notifications` is on.
- Only build habits get reminders. Archived habits never do.
- The plan covers 14 days. The default daily time is 20:00 (1200 minutes).
- Notification channel id `reminders`, name "Reminders".

## Review Focus
- A reminder time already past today: today is skipped and it starts tomorrow.
- A weekly habit whose target is met: no per-habit reminder for the rest of that week.
- A habit created today, then checked in: today's reminder disappears after sync.
- 3 or more habits left, with names on: "Read, Gym and 1 more are left today".
- Permission denied: nothing scheduled, the switch reverts, and the user is told.

---

### Task 1: Storage (migration v2, settings, habit reminder time)
**Files:** `src/lib/db/migrate.ts`, `src/lib/db/settings.ts` (new), `src/lib/db/habits.ts`, `src/lib/db/types.ts`, `src/lib/db/index.ts`, tests in `src/lib/db/__tests__/`.
**Produces:**
- `StoredHabit.reminderMinutes: number | null`
- `setHabitReminder(db, id, minutes | null)`
- `interface Settings { dailyReminderMinutes: number | null; showNames: boolean; updateChecks: boolean }`
- `getSettings(db): Promise<Settings>` (defaults: `null`, `false`, `true`)
- `updateSettings(db, patch: Partial<Settings>)`
- [ ] Tests: a v1 database migrates to v2 and keeps its rows; `reminderMinutes` round-trips; settings defaults and updates. Run, watch them fail, implement, pass.

### Task 2: `planReminders` (pure)
**Files:** `src/lib/reminders.ts`, `src/lib/__tests__/reminders.test.ts`.
**Produces:** `planReminders(items: HabitWithStats-like[], events by habit, settings, now: Moment, weekStartsOn, days = 14): PlannedReminder[]`, where `PlannedReminder = { id: string; at: Date; title: string; body: string }`.
- For each day d in [today, today+13] and each reminder time, skip if `at <= now`. On today, also skip when nothing applies (daily: every build habit is done today; per-habit: done today, or its weekly target is met this week). Future days are always scheduled; the next sync recomputes them.
- Copy as in the spec. Titles: daily "Streak", per-habit "Streak".
- [ ] Tests for every rule and Review Focus line, written first.

### Task 3: Scheduling and sync
**Files:** `src/lib/notifications.ts` (expo-notifications wrapper), `src/hooks/use-reminder-sync.ts`, `src/app/_layout.tsx`.
- `ensureReminderPermission(): Promise<boolean>` creates the channel, then asks.
- `syncReminders(db): Promise<void>` loads everything, runs `planReminders`, cancels all scheduled notifications and schedules the plan.
- Runs on startup, when AppState becomes active, and after every mutation. A module-level `requestSync()` debounces calls; `useHabitActions` and the screens call it after their db writes.
- Tapping a notification goes to `/`.

### Task 4: UI
**Files:** `src/app/settings.tsx` (new route, registered in `_layout.tsx`), `src/app/index.tsx` (settings icon in both title bars), `src/app/habit/[id].tsx` (Reminder row, build habits only and not archived), `src/components/icons.tsx` (settings and notifications icons).
- [ ] Verify: `npx tsc --noEmit`, `npx expo lint`, `npx jest`, Android `export:embed`. Then stop for on-phone testing.
