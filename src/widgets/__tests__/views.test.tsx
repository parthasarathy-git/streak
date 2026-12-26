import type { ReactElement } from 'react';

import { DOTS_PALETTE } from '@/theme/dots';

import { TICK } from '../actions';
import type { ChecklistRow, OneHabit, TodaySummary } from '../data';
import type { Look } from '../palette';
import { ChecklistWidget, HabitWidget, TodayWidget } from '../views';

interface Node {
  type: string;
  props: { text?: string; clickAction?: string; clickActionData?: unknown };
  children?: Node[];
}
// What the library itself runs before handing a widget to Android. It throws if a hook is called.
const { buildWidgetTree } = jest.requireActual<{ buildWidgetTree: (el: ReactElement) => Node }>(
  'react-native-android-widget/lib/commonjs/api/build-widget-tree',
);

const LOOKS: Look[] = [
  { c: DOTS_PALETTE.dark, dots: true },
  { c: DOTS_PALETTE.light, dots: false },
];
const SIZES = [
  { width: 110, height: 110, fontScale: 1 },
  { width: 160, height: 200, fontScale: 1.3 },
  { width: 340, height: 110, fontScale: 2 },
  { width: 340, height: 420, fontScale: 1 },
];

const all = (node: Node): Node[] => [node, ...(node.children ?? []).flatMap(all)];
const texts = (el: ReactElement) => all(buildWidgetTree(el)).flatMap((n) => n.props.text ?? []);
const everywhere = (draw: (look: Look, size: (typeof SIZES)[number]) => ReactElement) =>
  LOOKS.flatMap((look) => SIZES.map((size) => buildWidgetTree(draw(look, size))));

const summary = (over: Partial<TodaySummary> = {}): TodaySummary => ({ done: 1, total: 3, headline: '2 to go today', next: ['Read', 'Walk'], ...over });
const row = (over: Partial<ChecklistRow> = {}): ChecklistRow => ({ kind: 'habit', id: 'r', name: 'Read', detail: '', done: false, late: false, counts: true, ...over });
const week = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-2${i + 1}`, state: 'done' as const, isToday: i === 5 }));
const views: OneHabit[] = [
  { kind: 'none' },
  { kind: 'build', id: 'r', name: 'Read', value: '12', unit: 'days', message: 'Consistent', week },
  { kind: 'quit', id: 's', name: 'Sugar', value: '0', unit: 'days clean', message: 'Day one', progress: 0, goal: '7 days' },
];

it('draws every widget in every state, style and size', () => {
  for (const s of [summary(), summary({ done: 3, next: [] }), summary({ done: 0, total: 0, next: [] })]) {
    everywhere((look, size) => <TodayWidget summary={s} look={look} {...size} />);
    everywhere((look, size) => <ChecklistWidget rows={[row(), row({ kind: 'task', done: true })]} summary={s} look={look} {...size} />);
    everywhere((look, size) => <ChecklistWidget rows={[]} summary={s} look={look} {...size} />);
  }
  for (const view of views) everywhere((look, size) => <HabitWidget view={view} look={look} {...size} />);
});

it('names what is left when it fits, and counts the rest', () => {
  const next = ['A', 'B', 'C', 'D', 'E'];
  const at = (height: number) => texts(<TodayWidget summary={summary({ next })} look={LOOKS[0]} width={340} height={height} fontScale={1} />);
  expect(at(180)).toEqual(['1/3', '2 to go', 'A', 'B', 'and 3 more']);
  expect(at(110)).toEqual(['1/3', '2 to go today', 'A', 'and 4 more']);
});

it("puts the wanted state in each tick, not 'flip it'", () => {
  const rows = [row(), row({ kind: 'task', id: 't', name: 'Bank', done: true })];
  const tree = buildWidgetTree(<ChecklistWidget rows={rows} summary={summary()} look={LOOKS[0]} width={340} height={300} fontScale={1} />);
  const ticks = all(tree).filter((n) => n.props.clickAction === TICK);
  expect(ticks.map((n) => n.props.clickActionData)).toEqual([
    { kind: 'habit', id: 'r', done: true },
    { kind: 'task', id: 't', done: false },
  ]);
});
