@AGENTS.md

# Streak

Android-first habit streak app. Expo, TypeScript, Expo Router, expo-sqlite.

The developer knows React but is new to mobile: briefly explain anything mobile-specific.

## Product rules

- Local only: no accounts, backend or analytics.
- Two habit types:
  - **build**: the user checks in; target is daily or X times a week.
  - **quit**: runs automatically from a start time until a slip is logged.
- Store check-ins and slips as events. Calculate streaks from them; never store a streak count.
- For each event, save the UTC timestamp and the user's local date.
- A slip never erases history. Always keep best streak and total days.
- Notifications never show the habit name by default.

## Workflow

- Install Expo packages with `npx expo install`.
- One feature at a time. Stop after each so the developer can test on their phone.
