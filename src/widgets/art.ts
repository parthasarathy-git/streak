import { iconPath } from '@/components/icons';
import { blobPath, COOKIE } from '@/lib/shape';
import { filledDots } from '@/theme/dots';

/** Widgets draw from SVG text: Android turns each widget into a picture, so nothing in it moves. */
const svg = (size: number, body: string, height = size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${height}" viewBox="0 0 ${size} ${height}">${body}</svg>`;

const f = (n: number) => n.toFixed(2);

/** Part of a circle as a line, from `from` to `to` (0–1, clockwise from the top), waving `wave` dp in and out. */
function arc(middle: number, radius: number, from: number, to: number, wave: number): string {
  const steps = Math.max(2, Math.ceil((to - from) * 180));
  const waves = Math.round((2 * Math.PI * radius) / 15);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps;
    const angle = 2 * Math.PI * t - Math.PI / 2;
    const r = radius + wave * Math.sin(2 * Math.PI * waves * t);
    return `${i === 0 ? 'M' : 'L'}${f(middle + r * Math.cos(angle))} ${f(middle + r * Math.sin(angle))}`;
  }).join('');
}

interface Tones {
  color: string;
  track: string;
}

/** Today's ring: the app's wavy arc, or a circle of dots. */
export function ringSvg(size: number, progress: number, { color, track }: Tones, dots: boolean): string {
  const middle = size / 2;
  if (dots) {
    const count = size < 88 ? 24 : 36;
    const filled = filledDots(progress, count);
    const r = Math.min(size / 28, (Math.PI * size) / count / 3.2);
    const reach = middle - r * 1.4;
    const dot = (i: number) => {
      const angle = (2 * Math.PI * i) / count - Math.PI / 2;
      return `<circle cx="${f(middle + reach * Math.cos(angle))}" cy="${f(middle + reach * Math.sin(angle))}" r="${f(r)}" fill="${i < filled ? color : track}"/>`;
    };
    return svg(size, Array.from({ length: count }, (_, i) => dot(i)).join(''));
  }

  const stroke = Math.max(4, size / 20);
  const wave = size / 60;
  const radius = middle - stroke / 2 - wave;
  const line = (d: string, tone: string) => `<path d="${d}" fill="none" stroke="${tone}" stroke-width="${f(stroke)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (progress <= 0) return svg(size, line(arc(middle, radius, 0, 1, 0), track));
  if (progress >= 1) return svg(size, line(arc(middle, radius, 0, 1, 0), color));
  // Round ends stick out by half the stroke, so the gap between the two arcs allows for both.
  const gap = (stroke * 1.9) / (2 * Math.PI * radius);
  const rest = progress + gap < 1 - gap ? line(arc(middle, radius, progress + gap, 1 - gap, 0), track) : '';
  return svg(size, rest + line(arc(middle, radius, 0, progress, wave), color));
}

const disc = (size: number, r: number, fill: string) => `<circle cx="${size / 2}" cy="${size / 2}" r="${f(r)}" fill="${fill}"/>`;

/** The shape of a completed day: the cookie, or a plain circle in the Dot matrix style. */
const doneShape = (size: number, fill: string, dots: boolean) =>
  dots ? disc(size, size / 2, fill) : `<path d="${blobPath(size, COOKIE.lobes, COOKIE.amplitude)}" fill="${fill}"/>`;

function check(size: number, icon: number, fill: string, dots: boolean): string {
  const at = (size - icon) / 2;
  return `<g transform="translate(${f(at)} ${f(at)}) scale(${f(icon / 24)})"><path d="${iconPath('check', dots)}" fill="${fill}"/></g>`;
}

/** A habit's check-in button: a tonal circle that becomes the filled cookie. */
export function habitTickSvg(size: number, done: boolean, fill: string, mark: string, dots: boolean): string {
  return svg(size, (done ? doneShape(size, fill, dots) : disc(size, size / 2, fill)) + check(size, size * 0.5, mark, dots));
}

/** A task's tick: an outlined circle that fills. The cookie is kept for habits. */
export function taskTickSvg(size: number, done: boolean, line: string, mark: string, dots: boolean): string {
  if (done) return svg(size, disc(size, size / 2, line) + check(size, size * 0.66, mark, dots));
  return svg(size, `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}" fill="none" stroke="${line}" stroke-width="2"/>`);
}

/** One day of the week strip. `ring` outlines today while it's still open. */
export function daySvg(size: number, day: { done: boolean; fill: string; ring?: string }, dots: boolean): string {
  if (day.done) return svg(size, doneShape(size, day.fill, dots));
  const outline = day.ring ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}" fill="none" stroke="${day.ring}" stroke-width="2"/>` : '';
  return svg(size, disc(size, size / 2, day.fill) + outline);
}

/** A bar towards the next milestone: the wavy line, or a row of dots. */
export function barSvg(width: number, progress: number, { color, track }: Tones, dots: boolean): string {
  const height = 10;
  const y = height / 2;
  if (dots) {
    const count = Math.max(14, Math.round(width / 14));
    const filled = filledDots(progress, count);
    const step = (width - 5) / (count - 1);
    const dot = (i: number) => `<circle cx="${f(2.5 + step * i)}" cy="${y}" r="2.5" fill="${i < filled ? color : track}"/>`;
    return svg(width, Array.from({ length: count }, (_, i) => dot(i)).join(''), height);
  }
  const start = 2;
  const end = width - 2;
  const at = start + (end - start) * Math.min(1, Math.max(0, progress));
  const line = (d: string, tone: string) => `<path d="${d}" fill="none" stroke="${tone}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const steps = Math.max(1, Math.ceil((at - start) / 2));
  const waved = Array.from({ length: steps + 1 }, (_, i) => {
    const x = start + ((at - start) * i) / steps;
    return `${i === 0 ? 'M' : 'L'}${f(x)} ${f(y + 2.4 * Math.sin((x - start) / 6))}`;
  }).join('');
  const rest = at + 8 < end ? line(`M${f(at + 8)} ${y}L${f(end)} ${y}`, track) : '';
  return svg(width, rest + (progress > 0 ? line(waved, color) : ''), height);
}
