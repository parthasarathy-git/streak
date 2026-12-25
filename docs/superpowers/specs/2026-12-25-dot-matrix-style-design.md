# Dot matrix style

Short design. Requested 2026-12-25: a second look in the spirit of Nothing OS, added next to Material rather than replacing it.

## Behaviour

- Settings → Appearance starts with **Style**: Material (default) or Dot matrix. Saved in the settings table as `app_style`, so existing installs keep the look they have.
- **Theme** (System, Light, Dark) applies to both styles. Pure black, Wallpaper colours and Colour belong to Material, so they are hidden in Dot matrix. Their saved values are kept for switching back.
- Dot matrix changes the look only. Wording, layout, check-in and Undo behave the same.

## The look

- A fixed palette for every Material role (`src/theme/dots.ts`), so native Compose controls follow it too. Black or light grey page, plain cards, white or black as the main colour.
- One red, for "right now" only: today's ring on the calendar and the current hour on a quit clock. Errors use a lighter or darker red that is readable as text.
- Titles and figures in Doto Black (SIL Open Font License, bundled, so nothing is downloaded). Text under 22sp stays in the system font.
- Done days are plain circles instead of cookies. Wavy progress becomes dots, and icons are drawn on a 9×9 grid.

## Approaches

- **A style switch over the existing screens (chosen).** One set of screens; the palette, type, icons, progress and done shape read the style.
- **Another colour preset (rejected).** A preset is one seed colour that Material expands into a tinted palette, so it can't give pure black and white, dotted type or dotted progress.

## Welcome

Asked for on the same day: an introduction with setup on first install.

- Three steps: what Streak is (with a chain to try tapping), the look (style and theme), then the daily reminder and update checks. Every choice is optional and lives in Settings afterwards.
- Shown on fresh installs only. An install with habits, or with a past update check, is marked `welcome_done` without seeing it. Closing the app partway shows it again.
- Reminders and update checks don't start until it is finished, so nothing goes online before the person has seen that switch.
- It is a guarded route (`Stack.Protected`), so a notification or link can't skip it.
