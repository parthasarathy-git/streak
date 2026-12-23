# Reminders and in-app updates

Two independent features, built and tested one at a time (CLAUDE.md): reminders first, then updates.

## Why
- **Reminders:** so the user doesn't forget to check in. There's a daily nudge for everything left, plus a reminder at its own time for any habit that needs one.
- **Updates:** the app is installed from GitHub Releases, not the Play Store, so without this the user has to notice and download every new APK by hand.

## Constraints
- Notifications never show a habit's name by default (product rule). Names appear only after the user turns on "Show habit names".
- Local only, with one exception the developer approved (2026-12-23): the app may ask GitHub for the latest release. It sends nothing about the user or their habits, and the check can be switched off.
- Android never lets a sideloaded app update silently. The user always confirms on Android's own Install screen.
- Streaks are still calculated from events. Reminder settings are configuration, not streak data.

## Part 1: Reminders

### What the user sees
- **Settings screen**, opened from a settings icon on Today's top bar:
  - Daily reminder: a switch (off by default) and a time (default 8:00 pm).
  - Show habit names in notifications: a switch (off by default).
  - Updates: see Part 2.
- **Per-habit reminder:** on a build habit's detail screen, a "Reminder" row under Manage shows "Off" or a time. Tapping it opens the time picker, which also has a "Turn off" option.
- **Notification permission** is asked the first time any reminder is turned on, not on first launch. If the user refuses, the switch goes back to off and a snackbar explains how to enable it in Android settings.

### Rules
- **Daily reminder** fires at its time only if at least one build habit isn't done today. Text: "Streak · 2 habits left today". With names on: "Read and Gym are left today" (3 or more: "Read, Gym and 1 more are left today").
- **Per-habit reminder** fires at its time only if that habit isn't done today. Text: "Time for a check-in". With names on: "Read · time to check in". For weekly habits it fires every day until the week's target is met.
- Quit habits get no reminders: they need no check-in (developer's call can override).
- Tapping a notification opens Today.
- Archiving or deleting a habit cancels its reminders; restoring brings them back.

### Approaches
1. **Rolling schedule (chosen).** Schedule one-off notifications for the next 14 days. Today's notification is left out if it isn't needed (the habit is done, or everything is done). The schedule is rebuilt whenever the app opens or comes back to the foreground, and after any check-in, uncheck, slip, rename, archive, restore, delete or settings change. This is what lets reminders skip days that are already done. If the app isn't opened for 14 days, reminders stop until it's opened again.
2. Repeating daily trigger. It can't skip a done day, so it would nag after check-in. Rejected.
3. Background task that decides at fire time. Android limits and delays background work, so it's unreliable for an exact time. Rejected.

### Storage
Schema migration v2:
- `habits.reminder_minutes INTEGER NULL`: minutes after local midnight, NULL means off.
- `settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`: `daily_reminder_minutes` (NULL or absent = off), `show_names_in_notifications`, `update_checks`.

### Testable core
A pure function `planReminders(habits with stats, settings, now, days = 14) → { id, at, title, body }[]` holds every rule above, with Jest tests. The notification module only cancels everything and schedules what the plan returns.

## Part 2: In-app updates

### What the user sees
- **Settings → Updates:** the current version ("Version 1.1.0"), a "Check for updates automatically" switch (on by default) and a "Check now" button.
- When a newer release exists, a banner on Today says "Streak 1.2.0 is available" with **Update** and dismiss. Dismissing hides it until the next version.
- **Update** downloads the APK with a progress indicator, then opens Android's installer. The first time, Android asks the user to allow Streak to install apps. The app explains this in one line before sending them there.

### Rules
- An automatic check runs at most once a day, on app open: `GET https://api.github.com/repos/parxtaa/streak/releases/latest`. The tag `vX.Y.Z` is compared with the installed version name. The first `.apk` asset is used.
- A failed check (offline, or GitHub rate limit) is silent when automatic. "Check now" reports "You're up to date" or "Couldn't check for updates".
- It doesn't run in Expo Go or development builds, because there's no installed release to update.
- Needs the Android `REQUEST_INSTALL_PACKAGES` permission (app.json).

### Approaches
1. **Check GitHub Releases, then download and open the installer (chosen).** It works with the existing release pipeline, needs no accounts, and covers native changes.
2. EAS Update (over-the-air JavaScript updates). It needs an Expo account and EAS setup, and can't deliver native changes. Rejected for now. It could sit on top of option 1 later.
3. Open the Releases page in the browser. That's the fallback if the network check were refused; the developer allowed the check.

### Testable core
`isNewer(latestTag, installed)` and `pickApk(assets)`, with Jest tests.

## Left to the builder
Icon choice, exact layout of the Settings screen and banner, the notification channel name ("Reminders"), and where the per-habit reminder row sits under Manage.
