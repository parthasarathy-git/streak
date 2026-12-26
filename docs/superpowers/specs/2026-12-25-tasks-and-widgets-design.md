# Tasks tab and home screen widgets

Two features, built and tested one at a time (CLAUDE.md): tasks first, then widgets. Design approved 2026-12-25, with one-off tasks only.

## Why

Streak covers habits but not the one-time things in a day. Tasks sit beside habits so the whole day is in one app, and widgets show it (and tick it off) without opening the app.

## Part 1: Tasks

### What the user sees

- A bottom bar with **Habits** (today's screen, unchanged) and **Tasks**.
- Tasks are grouped: Overdue, Today, Upcoming, No date, and a collapsed "Done · 4".
- A task has a title, and optionally a note, a date and a time. A time needs a date.
- Tapping the circle completes it, with Undo. Tapping it under Done reopens it. Tapping the row edits it.
- The form is a sentence, like the new habit pledge: "I need to / call the bank / tomorrow / at 6:00 pm".

### Rules

- Tasks are **one-off**. Anything recurring is a habit, so the two tabs never overlap.
- Tasks never count toward streaks, Today's progress or the daily reminder.
- Setting a time sets a reminder. Its text is "A task is due" unless "Show names" is on in Settings.
- Tapping a task's reminder opens Tasks.
- Completing keeps both the UTC time and the local date, as events do.

### Builder's calls

- A task is overdue once its **day** has passed. A timed task stays under Today until midnight, with its time in the error colour once it has passed.
- Due dates are the phone's own date and time, with no zone: "Friday 6 pm" stays 6 pm after flying.
- The tick is a plain circle. The cookie shape stays reserved for completed habit days.
- Leaving the edit form saves, as renaming a habit does. Leaving a new task discards it, as a new habit does.
- At most 100 task reminders are scheduled, soonest first: Android allows an app 500 alarms and habits use some. Opening the app tops them up.
- Done shows the 50 most recent.

### Approaches

- **A separate `tasks` table and tab (chosen).** Habits and their streak rules stay untouched.
- **A third habit type (rejected).** Every streak, calendar and progress rule would need an exception for it.
- **Repeating tasks (rejected by the developer).** They blur "habit or task?".

## Part 2: Widgets

Own plan, after tasks have been tested on a phone.

- Three widgets, all resizable: **Today** (ring and what's left), **Checklist** (habits and tasks, tickable), **One habit** (streak and this week).
- They follow the app's style (Material or Dot matrix), light or dark, and colour settings.
- Names show on widgets, since the user places them there. After midnight a widget can take about 30 minutes to roll over.
- They need an installed APK; Expo Go can't show them.

### Approaches

- **`react-native-android-widget` (leading).** Draws with custom fonts and SVG, so the dotted type and the cookie carry over, and runs JavaScript on a tap, so a tick can be saved to the database.
- **`expo-widgets`.** Expo's own. On Android in SDK 58 it documents no custom fonts, no choosing a habit per widget and no timelines, and widget code can't reach the database while the app is closed.
- Chosen: `react-native-android-widget`. Confirmed on 2026-12-26 that 0.26.1 builds with React Native 0.88.2.
