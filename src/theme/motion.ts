/**
 * Motion tokens, after Material 3 Expressive's springs. Each is written as stiffness plus a
 * damping ratio (1 = no overshoot, lower = more give); Reanimated wants `damping`, which for
 * mass 1 is 2 · ratio · √stiffness.
 *
 * - spatial: shapes and positions moving (cookie morph, FAB, items rising). A slight settle.
 * - press: the quick return after a press. Barely any give, so it never wobbles.
 * - effects: colour and opacity. No overshoot at all.
 */
function spring(stiffness: number, dampingRatio: number) {
  return { stiffness, damping: 2 * dampingRatio * Math.sqrt(stiffness), mass: 1 } as const;
}

export const motion = {
  spatial: spring(380, 0.8),
  press: spring(700, 0.9),
  effects: spring(1600, 1),
  /** Things leaving: short and plain, so they get out of the way. */
  exitMs: 120,
} as const;
