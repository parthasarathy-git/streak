/**
 * Outline of a Material 3 Expressive style "cookie": a circle with `lobes` soft scallops.
 * `amplitude` is how deep the scallops dip, as a fraction of the radius (0 = plain circle).
 * Every shape uses the same number of points starting at the top centre, so two of them
 * can be morphed into each other point by point.
 *
 * Marked as a worklet so Reanimated can call it on the UI thread during the morph.
 */
export function blobPath(size: number, lobes: number, amplitude: number, points = 90): string {
  'worklet';
  const c = size / 2;
  let d = '';
  for (let i = 0; i < points; i++) {
    const theta = (2 * Math.PI * i) / points - Math.PI / 2;
    // Lobe peaks reach the edge (r = c); valleys dip to c * (1 - amplitude).
    const r = c * (1 - amplitude / 2 + (amplitude / 2) * Math.cos(lobes * (theta + Math.PI / 2)));
    const x = c + r * Math.cos(theta);
    const y = c + r * Math.sin(theta);
    // One decimal is sub-pixel at our sizes and keeps the string short to send each frame.
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

/** The signature shape: a 9-lobed cookie marks a completed day. */
export const COOKIE = { lobes: 9, amplitude: 0.16 } as const;
