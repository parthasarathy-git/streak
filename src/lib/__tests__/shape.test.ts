import { blobPath } from '../shape';

function points(d: string): [number, number][] {
  return [...d.matchAll(/[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}
const dist = ([x, y]: [number, number], c: number) => Math.hypot(x - c, y - c);

describe('blobPath', () => {
  it('draws a closed path with the requested number of points', () => {
    const d = blobPath(64, 9, 0.16, 90);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(points(d)).toHaveLength(90);
  });

  it('is a circle filling the box when amplitude is 0', () => {
    for (const p of points(blobPath(64, 9, 0, 72))) expect(dist(p, 32)).toBeCloseTo(32, 1);
  });

  it('makes lobes that touch the edge and dip inward by the amplitude', () => {
    const ds = points(blobPath(100, 9, 0.2, 180)).map((p) => dist(p, 50));
    expect(Math.max(...ds)).toBeCloseTo(50, 0);
    expect(Math.min(...ds)).toBeCloseTo(40, 0);
  });

  it('starts at the top centre, so shapes line up when morphing', () => {
    const [first] = points(blobPath(64, 9, 0.16, 90));
    expect(first[0]).toBeCloseTo(32, 1);
    expect(first[1]).toBeCloseTo(0, 1);
  });
});
