/**
 * Planning math for recorded soundscape layers. Pure and
 * testable. Playback wiring is blocked until licensed long-form recordings exist
 *.
 *
 * Each layer repeats its source with an equal-power crossfade at every boundary.
 * Layer lengths are chosen so their combined pattern only realigns after a very
 * long time (the LCM of the lengths), so no short repeat is audible.
 */

/** Equal-power gains at crossfade position t ∈ [0, 1]: out² + in² = 1. */
export function equalPowerGains(t: number): { out: number; in: number } {
  const c = Math.min(1, Math.max(0, t));
  return { out: Math.cos((c * Math.PI) / 2), in: Math.sin((c * Math.PI) / 2) };
}

/** Fills a Float32Array with an equal-power curve for Web Audio setValueCurveAtTime. */
export function equalPowerCurve(points: number, direction: "in" | "out"): Float32Array {
  const a = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const g = equalPowerGains(i / (points - 1));
    a[i] = direction === "in" ? g.in : g.out;
  }
  return a;
}

export interface LayerSpec {
  id: string;
  /** Usable source length in seconds (after trimming). */
  lengthSec: number;
  /** Crossfade length, tuned per content. Must be well under half the source length. */
  crossfadeSec: number;
}

export interface LayerIteration {
  layerId: string;
  startSec: number;
  /** Offset into the source, randomized so each pass starts at a different point. */
  offsetSec: number;
  fadeInSec: number;
  fadeOutSec: number;
}

/** Validates a layer set: crossfade bounds, and that the layers don't realign often. */
export function validateLayers(layers: LayerSpec[], minRealignSec = 4 * 3600): string[] {
  const issues: string[] = [];
  for (const l of layers) {
    if (l.crossfadeSec <= 0 || l.crossfadeSec > l.lengthSec / 4) issues.push(`${l.id}: crossfade must be in (0, length/4]`);
  }
  const ms = layers.map((l) => Math.round(l.lengthSec * 1000));
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  let lcm = ms[0] ?? 0;
  for (const m of ms.slice(1)) lcm = (lcm / gcd(lcm, m)) * m;
  if (layers.length > 1 && lcm / 1000 < minRealignSec) issues.push(`layers realign every ${Math.round(lcm / 1000)} s (< ${minRealignSec} s)`);
  return issues;
}

/**
 * Plans iterations for one layer across a window. `rand` returns uniform [0, 1).
 * Each pass starts crossfadeSec before the previous one ends.
 */
export function planLayer(layer: LayerSpec, windowSec: number, rand: () => number): LayerIteration[] {
  const out: LayerIteration[] = [];
  const maxOffset = Math.max(0, layer.lengthSec * 0.5);
  let t = 0;
  while (t < windowSec) {
    const offsetSec = rand() * maxOffset;
    const playable = layer.lengthSec - offsetSec;
    out.push({ layerId: layer.id, startSec: t, offsetSec, fadeInSec: layer.crossfadeSec, fadeOutSec: layer.crossfadeSec });
    t += playable - layer.crossfadeSec;
  }
  return out;
}
