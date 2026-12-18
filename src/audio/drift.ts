/**
 * Fall-asleep fade: lowers the level slowly, along a straight line in decibels (which the ear
 * hears as an even descent), then holds the quieter level for the rest of the night.
 */
export const DRIFT_MINUTES = [20, 30, 45] as const;
export type DriftMinutes = (typeof DRIFT_MINUTES)[number];
/** How far the fade goes: −9 dB is clearly quieter but still present, so silence doesn't wake you. */
export const DRIFT_FLOOR_DB = -9;

export function driftCurve(points: number, fromGain: number, floorDb = DRIFT_FLOOR_DB): Float32Array {
  const curve = new Float32Array(points);
  const fromDb = 20 * Math.log10(Math.max(fromGain, 1e-4));
  const toDb = Math.min(fromDb, floorDb);
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    curve[i] = 10 ** ((fromDb + (toDb - fromDb) * t) / 20);
  }
  return curve;
}
