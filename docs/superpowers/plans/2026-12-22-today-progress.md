# Today Progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each row on Today shows progress toward the next 7-day milestone and one true, encouraging line; quit rows can log a slip from Today.

**Architecture:** Pure functions in `src/lib/progress.ts` turn existing `BuildStats`/`QuitStats` into `{ progress, label, message }`; row components render it. Slip reuses `useHabitActions().slip`.

**Tech Stack:** Expo SDK 58, TypeScript, Jest (jest-expo), @expo/ui `LinearWavyProgressIndicator`.

**Spec:** `docs/superpowers/specs/2026-12-22-today-progress-design.md`

## Global Constraints

- Milestones every 7 days: 7, 14, 21, …
- Nothing stored: derive from stats only.
- Copy: no exclamation marks; "·" separator; numbers must match the stats.
- Build habits get no failure log.

## Review Focus

- Streak exactly on a milestone (7, 14): bar full, label that milestone, not empty toward the next.
- Weekly habit over target (4 of 3): progress capped at 1.
- Singular units: "1 day", "1 week", "Close · 1 day to beat your best".
- Quit habit created moments ago, no slips: "Day one", progress ≈ 0, label "7 days".
- Quit habit just slipped (currentDays 0, slipCount > 0): "Fresh start · best B days".

---

### Task 1: Progress and message rules

**Files:**
- Create: `src/lib/progress.ts`
- Test: `src/lib/__tests__/progress.test.ts`

**Interfaces:**
- Produces:
  - `interface HabitProgress { progress: number; label: string; message: string }`
  - `buildProgress(stats: BuildStats, target: BuildTarget): HabitProgress`
  - `quitProgress(stats: QuitStats): HabitProgress`
  - `isMilestone(current: number): boolean` (daily: `current > 0 && current % 7 === 0`)
  - `MILESTONE_DAYS = 7`

- [ ] **Step 1: Write the failing tests** covering every row of the spec's message table (build daily, build weekly, quit), the progress rules, and each Review Focus line.
- [ ] **Step 2: Run** `npx jest src/lib/__tests__/progress.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the rules exactly as the spec's table, first match wins. Weekly build uses "weeks" and the "Consistent" threshold is 2 weeks.
- [ ] **Step 4: Run** the same command. Expected: PASS.

### Task 2: Render on Today, milestone snackbar, slip button

**Files:**
- Modify: `src/components/habit-rows.tsx` (BuildRow/QuitRow: message as supporting text, wavy line + label under it; QuitRow gets `onSlip` and a 48dp ↺ icon button)
- Modify: `src/components/grouped-list.tsx` (ListRow: optional `below` slot under supporting)
- Modify: `src/components/icons.tsx` (add `restart` path)
- Modify: `src/hooks/use-habit-actions.tsx` (doCheckIn: when the new streak `isMilestone`, message "<name>: N days. Milestone reached")
- Modify: `src/app/index.tsx` (pass `onSlip={() => slip(item.habit, item.stats.currentMs)}`)

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Verify** `npx tsc --noEmit`, `npx expo lint`, `npx jest`, and `npx expo export --platform android` all pass.
- [ ] **Step 3: Stop** for on-phone testing; commit when the developer confirms.
