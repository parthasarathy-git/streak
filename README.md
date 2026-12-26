<p align="center"><img src="assets/images/logo.svg" width="112" alt="Streak logo: an ember cookie shape with a check mark"></p>

# Streak

A habit tracker for Android that keeps your chain unbroken. Build the habits you want and quit the ones you don't. Everything stays on your phone.

[![CI](https://github.com/parxtaa/streak/actions/workflows/ci.yml/badge.svg)](https://github.com/parxtaa/streak/actions/workflows/ci.yml)
[![Android](https://github.com/parxtaa/streak/actions/workflows/android.yml/badge.svg)](https://github.com/parxtaa/streak/actions/workflows/android.yml)
[![Latest release](https://img.shields.io/github/v/release/parxtaa/streak?label=APK)](https://github.com/parxtaa/streak/releases/latest)

## Screenshots

**Dot matrix**

| Today | Today, light | Habit detail | Quit habit, light | Welcome |
|---|---|---|---|---|
| ![Today in Dot matrix, dark](docs/screenshots/dots-today.png) | ![Today in Dot matrix, light](docs/screenshots/dots-today-light.png) | ![Habit detail in Dot matrix](docs/screenshots/dots-detail.png) | ![Quit habit in Dot matrix, light](docs/screenshots/dots-quit.png) | ![Welcome in Dot matrix](docs/screenshots/dots-welcome.png) |

**Material**

| Today | Habit detail | New habit | Quit habit | Archived |
|---|---|---|---|---|
| ![Today](docs/screenshots/today.png) | ![Habit detail](docs/screenshots/detail.png) | ![New habit](docs/screenshots/new-habit.png) | ![Quit habit](docs/screenshots/quit.png) | ![Archived](docs/screenshots/archived.png) |

<sub>The Dot matrix pictures were rendered in a browser from the app's own screens, so a phone may differ slightly.</sub>

## Features

- **Two kinds of habit**
  - **Build:** check in every day, or a set number of times a week ("Gym, 3 times a week").
  - **Quit:** the clock starts by itself and keeps running until you log a slip ("Quitting sugar").
- **Today at a glance.** Each habit shows a progress line toward its next 7-day milestone and a short note based on its real record, like "Consistent · 12 days without a miss" or "Close · 2 days to beat your best".
- **Check in with one tap**, tap again to uncheck, and Undo either way. Forgot yesterday? Fill in any of the last 7 days from the habit's calendar.
- **Slips don't erase history.** Logging a slip restarts the clock, but your best run and total days are kept. Slip straight from Today, or say it happened earlier.
- **Tasks** in a second tab, for things you do once: a title, and a note, date and time if you want them. They're grouped into overdue, today, upcoming and no date, ticked off with one tap and Undo, and kept apart from your streaks.
- **Home screen widgets** in your current style and colours, light or dark, in any size:
  - **Today:** the progress ring and what's left.
  - **Checklist:** today's habits and tasks, ticked off without opening the app.
  - **One habit:** the streak of a habit you choose, with this week's days, or the way to the next milestone for something you're quitting.
- **Rename, archive and restore.** Archived habits keep their full history and can come back to Today at any time.
- **Reminders**
  - A **daily reminder** at a time you choose, which only fires when something is still left today: "2 habits left today".
  - A **reminder per build habit**, until it's done for the day, or the week's target is met.
  - A **reminder per task**, when you give it a time.
  - Notifications don't name your habits or tasks unless you turn that on. Widgets do show names, since you place them yourself.
- **A short welcome** on first launch explains the app and lets you pick a look and a daily reminder.
- **Two styles.** **Material**, the default, or **Dot matrix**: black, white and one red, with dotted titles, icons and progress. Switch in Settings → Appearance.
- **Make it yours.** Follow the system theme or always use light or dark. In the Material style, use **pure black** on AMOLED screens, and take colours from your wallpaper (Material You, Android 12+) or pick one of six presets. Material 3 Expressive motion throughout.
- **Updates from inside the app.** When a new version is published, a banner on Today offers it: Streak downloads it and hands it to Android's installer.
- **What's new.** Settings → About lists the changes in every version, also in [CHANGELOG.md](CHANGELOG.md).
- **Private by design.** No account, no server, no analytics. Your habits live in a database on your phone. The only thing Streak asks the internet is whether a newer release exists on GitHub, once a day, and you can switch that off.

## Install

1. On your Android phone, open the [latest release](https://github.com/parxtaa/streak/releases/latest) and download the `.apk` file.
2. Open it. If Android asks, allow your browser or file manager to install unknown apps.
3. That's it. From version 1.2.0 on, Streak tells you when a new version is out and updates itself: tap **Update** on the banner, and allow Streak to install apps the first time Android asks. Your habits are kept.

To check by hand, open Settings → Updates → **Check now**. You can also download any version from [Releases](https://github.com/parxtaa/streak/releases) and install it over the old one.

Streak isn't on the Play Store yet. See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## How streaks are counted

- Every check-in and slip is stored as an event with the exact time (UTC) and your local date. Streaks are always worked out from those events and never stored, so they can't drift out of sync.
- **Daily habits** count days in a row. **Weekly habits** count weeks in a row where you hit your target, and weeks follow your phone's locale (Monday or Sunday first).
- **Quit habits** count full 24-hour days since the last slip.
- Crossing time zones doesn't break a streak, even when a date is skipped flying east over the date line.
- Milestones come every 7 days: 7, 14, 21 and so on.

## Development

Built with [Expo](https://expo.dev) SDK 58, TypeScript, [Expo Router](https://docs.expo.dev/router/introduction/) and [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/).

You need Node.js 24 and an Android phone with [Expo Go](https://expo.dev/go) (or an Android emulator).

```bash
npm ci
npx expo start
```

Scan the QR code with Expo Go to open the app on your phone. Saving a file reloads the app.

In Expo Go, reminders use Expo Go's own notification channel, and **Update** opens the release page instead of installing, since there's no installed Streak to replace. Home screen widgets aren't there either: they're native code that Expo Go doesn't have. To try widgets or the real update flow, install the test APK from a pull request's Android run.

| Command | What it does |
|---|---|
| `npm test` | Run the Jest unit tests |
| `npx expo lint` | Lint |
| `npx tsc --noEmit` | Typecheck |
| `npx expo-doctor` | Check Expo dependencies and config |
| `npx expo install <package>` | Add a package at the version that matches the SDK |
| `npm run changelog` | Write `CHANGELOG.md` from `src/lib/changelog.json` |

The `android/` folder is generated from `app.json` by `npx expo prebuild` and is never committed. Change native settings in `app.json` or with config plugins.

### Project layout

```
src/
  app/          Screens. Every file is a route (Expo Router)
  components/   Shared UI: check button, calendar, FAB menu, grouped list
  hooks/        Data loading, the clock, check-in and slip actions
  lib/
    streak/            Streak rules as pure TypeScript, with tests
    db/                SQLite schema, migrations, queries and settings
    progress.ts        Milestones and the encouraging notes on Today
    tasks.ts           Task groups, due labels and form rules (pure, tested)
    reminders.ts       Which reminders to schedule and their wording (pure, tested)
    notifications.ts   Schedules those reminders with expo-notifications
    updates.ts         Release version checks (pure, tested)
    update-store.ts    Checks GitHub, downloads the APK, opens the installer
    changelog.json     The changelog, shown in the app and written to CHANGELOG.md
  widgets/             Home screen widgets: what they show (pure, tested), how they're drawn, and the
                       background handler for taps and half-hourly updates
  theme/               Material You palette, Dot matrix style, colour presets, type scale and motion springs
index.ts               Entry file: starts Expo Router and registers the widgets
scripts/               Icon generator and changelog script
docs/                  Design notes and plans
```

## CI/CD

| Workflow | When | What it does |
|---|---|---|
| [CI](.github/workflows/ci.yml) | Every pull request and push to `main` | Lint, typecheck, unit tests, `expo-doctor` and the Android JavaScript bundle |
| [Android](.github/workflows/android.yml) | Pull requests | Builds a test APK and attaches it to the run under Artifacts |
| [Android](.github/workflows/android.yml) | **Run workflow** with a version, or a version tag (`v1.2.0`) | Builds a signed APK and publishes it as a GitHub Release |

To release:

1. In `src/lib/changelog.json`, rename the `Unreleased` entry to the new version and give it today's date. Run `npm run changelog` to update `CHANGELOG.md`, and merge that change into `main` through a pull request.
2. On GitHub, open **Actions → Android → Run workflow**, keep the branch on `main`, type the version (like `1.3.0`) and press **Run workflow**. It builds and signs the app, creates the tag and publishes the release.

Pushing a tag from a terminal does the same:

```bash
git checkout main && git pull
git tag v1.3.0
git push origin v1.3.0
```

The release build stops if the changelog has no entry for the version, because the app shows it under What's new. Once the release is published, installed copies of Streak find it on their next daily check.

The version is the name shown on the phone. Each build's version code is the workflow run number, which always goes up, so every release installs over the last.

`main` is protected: changes go in through a pull request, and both "Lint, typecheck, test" and "Build APK" must pass before merging.

Release APKs are signed with a key stored in the repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Every release must use the same key, or phones refuse to install the update.

## License

[MIT](LICENSE) © 2026 Parthasarathy Venkidusamy M
