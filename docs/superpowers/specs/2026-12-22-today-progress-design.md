# Today: progress toward 7-day milestones, encouragement, slip from Today

## Why
Today should feel rewarding at a glance: each habit shows how far it is toward its next
milestone and a short, true line about how it's going, so people stay motivated without
opening each habit. Quit habits can be reset (slip logged) right from Today.

## Goals
- Every row on Today shows a progress line toward the next 7-day milestone.
- Every row shows one encouraging line derived from real stats.
- Quit rows can log a slip from Today.

## Non-goals / anti-goals
- No stored milestones or counts: everything is derived from events (product rule).
- No invented or exaggerated praise, no exclamation marks; it must match the numbers.
- Build habits get no "I failed" log: a missed day already breaks the chain.
- The Today hero card is unchanged.

## Design (approved in conversation)
Milestones are every 7 days: 7, 14, 21, …

Progress:
- Daily build: `current % 7 / 7` toward the next multiple of 7. When `current > 0` and
  `current % 7 === 0` the bar is full (milestone just reached). Label: the milestone, e.g. "14 days".
- Weekly build: `thisWeekCount / timesPerWeek` (capped at 1). Label: "2 of 3 this week".
- Quit: `currentMs` toward the next multiple of 7 days, continuous. Label: e.g. "7 days".

Message, first matching rule wins (N = current, B = best, unit day/week as in stats):

| Build | Quit (days) |
|---|---|
| totalDays 0 → "Fresh start" | slipCount 0 and currentDays 0 → "Day one" |
| N 0 → "New chain · best B days" | currentDays 0 → "Fresh start · best B days" |
| N ≥ B and N ≥ 7 days (2 weeks) → "Consistent · N days without a miss" ("N weeks on target") | record and ≥ 7 → "Determined · N days clean" |
| N ≥ B → "Building · N days in a row" ("N weeks in a row") | record → "Holding on · N days clean" |
| B − N ≤ 3 → "Close · K days to beat your best" | B − N ≤ 3 → "Close · K days to beat your best" |
| else → "Back on track · N days" | else → "Back at it · N days clean" |

A check-in that lands a daily habit on a multiple of 7 changes its snackbar to
"<name>: N days. Milestone reached" (Undo still offered).

Slip from Today: quit rows get a trailing ↺ icon button (48dp target) that opens the existing
slip confirmation (`useHabitActions().slip`), including "It happened earlier" and Undo.

## Approaches
1. Pure function in `src/lib/progress.ts` (`habitProgress(item) → { progress, label, message }`),
   unit-tested; rows only render it. **Chosen**: testable, matches the streak-logic style.
2. Compute inline in the row components. Rejected: untestable, duplicates rules.

## Left to the builder
Exact row layout (wavy line under the supporting text), icon path for ↺, accessibility labels.
