'use no memo';
// Widgets are drawn by calling these functions directly, outside React. Hooks can't run here, and
// the line above keeps the React Compiler from adding its own.

import type { ReactNode } from 'react';
import { FlexWidget, ListWidget, OverlapWidget, SvgWidget, TextWidget, type ColorProp, type FlexWidgetStyle, type TextWidgetStyle } from 'react-native-android-widget';

import { localTime } from '@/lib/reminders';
import { DOTS_FONT } from '@/theme/dots';

import { TICK, type Tick } from './actions';
import { barSvg, daySvg, habitTickSvg, ringSvg, taskTickSvg } from './art';
import type { ChecklistRow, OneHabit, TodaySummary, WeekDay } from './data';
import type { Look } from './palette';

interface Size {
  width: number;
  height: number;
  /** The phone's text size setting: 1 is normal. A widget can't grow, so bigger text means fewer lines. */
  fontScale: number;
}

const PAD = 16;
/** Where a tap opens the app. The `streak://` addresses are the app's own routes. */
const open = (path: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `streak:///${path}` } });

/** Headlines without their " today", for where there's no room for it. */
const short = (headline: string) => headline.replace(/ today$/, '');

const hex = (color: string) => color as ColorProp;

/** The dot font for titles and figures in the Dot matrix style, as in the app. Its smaller text stays Roboto. */
function Txt({ text, size, color, look, title, strong, lines = 1, style }: { text: string; size: number; color: string; look: Look; title?: boolean; strong?: boolean; lines?: number; style?: TextWidgetStyle }) {
  const dotted = title && look.dots;
  return (
    <TextWidget
      text={text}
      maxLines={lines}
      truncate="END"
      style={{
        fontSize: size,
        color: hex(color),
        ...(dotted ? { fontFamily: DOTS_FONT } : { fontWeight: strong ? '500' : 'normal' }),
        ...style,
      }}
    />
  );
}

function Card({ color, onTap, label, children, style }: { color: string; onTap: ReturnType<typeof open>; label: string; children: ReactNode; style?: FlexWidgetStyle }) {
  return (
    <FlexWidget {...onTap} accessibilityLabel={label} style={{ width: 'match_parent', height: 'match_parent', backgroundColor: hex(color), borderRadius: 28, ...style }}>
      {children}
    </FlexWidget>
  );
}

/** How today is going: the ring, and what's left once there's room to say it. */
export function TodayWidget({ summary, look, width, height, fontScale }: Size & { summary: TodaySummary; look: Look }) {
  const { c, dots } = look;
  const ink = c.onPrimaryContainer;
  const { done, total, headline, next } = summary;
  const wide = width >= 220;
  const label = total > 0 ? `${done} of ${total} done today. ${headline}` : headline;

  if (total === 0) {
    return (
      <Card color={c.primaryContainer} onTap={open('')} label={label} style={{ padding: PAD, justifyContent: 'center', flexGap: 4 }}>
        <Txt look={look} text={headline} title size={wide ? 22 : 18} lines={2} color={ink} />
        {headline === 'Start a chain' && height >= 120 ? <Txt look={look} text="Tap to add a habit" size={14} lines={2} color={ink} /> : null}
      </Card>
    );
  }

  // Beside the text, or above one line of it.
  const caption = !wide && height >= 140;
  const ring = Math.round(Math.max(56, Math.min(wide ? width * 0.42 : width - PAD * 2, height - PAD * 2 - (caption ? 26 * fontScale : 0), 132)));
  const figure = (
    <OverlapWidget style={{ width: ring, height: ring }}>
      <SvgWidget
        svg={ringSvg(ring, done / total, { color: dots ? ink : c.primary, track: dots ? `${ink.slice(0, 7)}33` : c.surfaceContainerLowest }, dots)}
        style={{ width: ring, height: ring }}
      />
      <FlexWidget style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
        <TextWidget
          text={`${done}/${total}`}
          maxLines={1}
          // Has to fit inside the ring, whatever the phone's text size.
          allowFontScaling={false}
          style={{ fontSize: Math.round(ring * (done + total > 18 ? 0.2 : 0.26)), color: hex(ink), ...(dots ? { fontFamily: DOTS_FONT } : { fontWeight: '500' }) }}
        />
      </FlexWidget>
    </OverlapWidget>
  );

  if (!wide) {
    return (
      <Card color={c.primaryContainer} onTap={open('')} label={label} style={{ alignItems: 'center', justifyContent: 'center', flexGap: 6 }}>
        {figure}
        {caption ? <Txt look={look} text={short(headline)} strong size={14} color={ink} /> : null}
      </Card>
    );
  }

  // The dot font is about a quarter wider than Roboto.
  const fits = width - ring - PAD * 3 >= (dots ? 190 : 150) * fontScale;
  const room = Math.max(0, Math.min(3, Math.floor((height - PAD * 2 - 28 * fontScale) / (21 * fontScale))));
  const names = next.length > room ? next.slice(0, Math.max(0, room - 1)) : next;
  // "3 to go, and 3 more" would count them twice: say it only after a name.
  const more = names.length > 0 ? next.length - names.length : 0;
  return (
    <Card color={c.primaryContainer} onTap={open('')} label={label} style={{ flexDirection: 'row', alignItems: 'center', padding: PAD, flexGap: PAD }}>
      {figure}
      <FlexWidget style={{ flex: 1, width: 0, flexGap: 2 }}>
        <Txt look={look} text={fits ? headline : short(headline)} title size={20} color={ink} />
        {names.map((name) => (
          <Txt key={name} look={look} text={name} size={14} color={ink} />
        ))}
        {more > 0 ? <Txt look={look} text={`and ${more} more`} size={14} color={ink} /> : null}
      </FlexWidget>
    </Card>
  );
}

function Tickbox({ row, look }: { row: ChecklistRow; look: Look }) {
  const { c, dots } = look;
  const art =
    row.kind === 'habit'
      ? habitTickSvg(32, row.done, row.done ? c.primary : c.secondaryContainer, row.done ? c.onPrimary : c.onSecondaryContainer, dots)
      : taskTickSvg(24, row.done, row.done ? c.primary : c.outline, c.onPrimary, dots);
  const size = row.kind === 'habit' ? 32 : 24;
  const tick: Tick = { kind: row.kind, id: row.id, done: !row.done };
  return (
    <FlexWidget
      clickAction={TICK}
      clickActionData={{ ...tick }}
      accessibilityLabel={row.done ? `${row.name}: done. Tap to undo` : `Mark ${row.name} done`}
      // 48dp is the smallest comfortable touch target on Android.
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 }}>
      <SvgWidget svg={art} style={{ width: size, height: size }} />
    </FlexWidget>
  );
}

function Row({ row, look }: { row: ChecklistRow; look: Look }) {
  const { c } = look;
  const target = row.kind === 'habit' ? open(`habit/${row.id}`) : open('tasks');
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: PAD }}>
      <Tickbox row={row} look={look} />
      <FlexWidget {...target} accessibilityLabel={[row.name, row.detail].filter(Boolean).join(', ')} style={{ flex: 1, width: 0, height: 48, justifyContent: 'center', paddingLeft: 4 }}>
        <Txt look={look} text={row.name} size={16} color={row.done ? c.onSurfaceVariant : c.onSurface} />
        {row.detail ? <Txt look={look} text={row.detail} size={12} color={row.late ? c.error : c.onSurfaceVariant} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}

/** Today's habits and tasks, each with a tick that works from the home screen. */
export function ChecklistWidget({ rows, summary, look, height }: Size & { rows: ChecklistRow[]; summary: TodaySummary; look: Look }) {
  const { c } = look;
  if (rows.length === 0) {
    return (
      <Card color={c.surface} onTap={open('')} label={summary.headline} style={{ padding: PAD, alignItems: 'center', justifyContent: 'center', flexGap: 4 }}>
        <Txt look={look} text={summary.headline} title size={20} color={c.onSurface} />
        <Txt look={look} text={summary.headline === 'Start a chain' ? 'Tap to add a habit' : 'Habits and tasks for today show here'} size={14} lines={2} color={c.onSurfaceVariant} style={{ textAlign: 'center' }} />
      </Card>
    );
  }
  // Too short for a heading and two rows: the rows matter more.
  const heading = height >= 150;
  return (
    <Card color={c.surface} onTap={open('')} label={summary.headline} style={{ paddingTop: heading ? 14 : 6, paddingBottom: 6 }}>
      {heading ? (
        <FlexWidget style={{ width: 'match_parent', paddingHorizontal: PAD, paddingBottom: 4 }}>
          <Txt look={look} text={summary.total > 0 ? summary.headline : 'This week'} title size={20} color={c.onSurface} />
        </FlexWidget>
      ) : null}
      <ListWidget style={{ width: 'match_parent', height: 'match_parent' }}>
        {rows.map((row) => (
          <Row key={`${row.kind}${row.id}`} row={row} look={look} />
        ))}
      </ListWidget>
    </Card>
  );
}

function Day({ day, size, letter, look }: { day: WeekDay; size: number; letter: boolean; look: Look }) {
  const { c, dots } = look;
  // Red marks "today" in the Dot matrix style, as on its calendar.
  const now = dots ? c.tertiary : c.primary;
  const fill = day.state === 'done' ? c.primary : day.state === 'empty' ? c.surfaceContainerHighest : c.surfaceContainer;
  return (
    <FlexWidget style={{ alignItems: 'center', flexGap: 3 }}>
      {letter ? (
        <Txt look={look} text={localTime(day.date, 0).toLocaleDateString(undefined, { weekday: 'narrow' })} strong size={11} color={day.isToday ? (dots ? c.error : c.primary) : c.onSurfaceVariant} />
      ) : null}
      <SvgWidget svg={daySvg(size, { done: day.state === 'done', fill, ring: day.isToday ? now : undefined }, dots)} style={{ width: size, height: size }} />
    </FlexWidget>
  );
}

/** One habit: its streak, and this week's days or the way to the next milestone. */
export function HabitWidget({ view, look, width, height, fontScale }: Size & { view: OneHabit; look: Look }) {
  const { c, dots } = look;
  if (view.kind === 'none') {
    return (
      <Card color={c.surface} onTap={open('')} label="No habit chosen" style={{ padding: PAD, justifyContent: 'center', flexGap: 4 }}>
        <Txt look={look} text="No habit chosen" title size={18} lines={2} color={c.onSurface} />
        <Txt look={look} text="Hold this widget to choose one" size={14} lines={2} color={c.onSurfaceVariant} />
      </Card>
    );
  }

  const inner = width - PAD * 2;
  const roomy = height / fontScale >= 140;
  const narrow = width / fontScale < 150;
  const figure = height >= 140 ? 45 : Math.round(34 / fontScale);
  const label = `${view.name}: ${view.value} ${view.unit}. ${view.message}`;
  // "Consistent · 12 days without a miss": when that's too long, its first word says enough.
  const note = view.message.length * 7 * fontScale > inner ? view.message.split(' · ')[0] : view.message;
  const day = Math.min(24, Math.floor((inner - 6 * 4) / 7));
  return (
    <Card color={c.surface} onTap={open(`habit/${view.id}`)} label={label} style={{ padding: PAD, justifyContent: 'space-between' }}>
      <Txt look={look} text={view.name} strong size={16} color={c.onSurface} />
      <FlexWidget style={{ width: 'match_parent' }}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'flex-end', flexGap: 6 }}>
          <TextWidget
            text={view.value}
            maxLines={1}
            allowFontScaling={false}
            style={{ fontSize: figure, color: hex(c.onSurface), ...(dots ? { fontFamily: DOTS_FONT } : { fontWeight: '500' }) }}
          />
          {narrow && width < 150 && fontScale > 1.15 ? null : (
            <Txt look={look} text={narrow ? view.unit.split(' ')[0] : view.unit} size={14} color={c.onSurfaceVariant} style={{ paddingBottom: figure > 40 ? 9 : 6 }} />
          )}
        </FlexWidget>
        {height / fontScale >= 170 ? <Txt look={look} text={note} size={14} color={c.onSurfaceVariant} /> : null}
      </FlexWidget>
      {view.kind === 'build' ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
          {view.week.map((d) => (
            <Day key={d.date} day={d} size={day} letter={roomy} look={look} />
          ))}
        </FlexWidget>
      ) : (
        <FlexWidget style={{ width: 'match_parent', flexGap: 4 }}>
          <SvgWidget svg={barSvg(inner, view.progress, { color: c.primary, track: c.surfaceContainerHighest }, dots)} style={{ width: inner, height: 10 }} />
          {roomy ? <Txt look={look} text={`Next: ${view.goal}`} size={12} color={c.onSurfaceVariant} /> : null}
        </FlexWidget>
      )}
    </Card>
  );
}
