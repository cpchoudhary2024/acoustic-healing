import { describe, expect, it } from "vitest";
import { SoundscapeGenerator, type SoundscapePreset } from "@/audio/dsp/soundscape";
import { NOMINAL_RMS } from "@/audio/dsp/noise";
import { signalStats } from "@/audio/dsp/analysis";

const SR = 48000;

function render(preset: SoundscapePreset, seconds: number, seed = 7) {
  const g = new SoundscapeGenerator(preset, SR, seed);
  const n = Math.floor(SR * seconds);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  g.fill(l, r);
  return { l, r, g };
}

/** RMS envelope in 250 ms frames. */
function envelope(x: Float32Array) {
  const hop = SR / 4;
  const e: number[] = [];
  for (let i = 0; i + hop <= x.length; i += hop) e.push(signalStats(x.subarray(i, i + hop)).rms);
  return e;
}

describe.each(["rain", "surf"] as const)("%s soundscape", (preset) => {
  const { l, r, g } = render(preset, 300);

  it("never clips, has no NaN and negligible DC", () => {
    expect(g.clipCount).toBe(0);
    for (const ch of [l, r]) {
      const s = signalStats(ch);
      expect(s.nonFinite).toBe(0);
      expect(s.peak).toBeLessThan(0.6);
      expect(Math.abs(s.dcOffset)).toBeLessThan(0.005);
    }
  });

  it("long-term level is near nominal and stable minute to minute", () => {
    const perMinute: number[] = [];
    for (let m = 0; m < 5; m++) perMinute.push(20 * Math.log10(signalStats(l.subarray(m * 60 * SR, (m + 1) * 60 * SR)).rms / NOMINAL_RMS));
    for (const db of perMinute) expect(Math.abs(db)).toBeLessThan(2);
    expect(Math.max(...perMinute) - Math.min(...perMinute)).toBeLessThan(2);
  });

  it("has no sudden level jumps between adjacent 250 ms frames", () => {
    const e = envelope(l).map((v) => 20 * Math.log10(v));
    let worst = 0;
    for (let i = 1; i < e.length; i++) worst = Math.max(worst, Math.abs(e[i]! - e[i - 1]!));
    expect(worst).toBeLessThan(preset === "surf" ? 4 : 3);
  });

  it("has no periodic repetition in its intensity envelope (1–60 s lags)", () => {
    const e = envelope(l);
    const mean = e.reduce((a, b) => a + b, 0) / e.length;
    const d = e.map((v) => v - mean);
    const var0 = d.reduce((a, b) => a + b * b, 0);
    const acf: number[] = [];
    for (let lag = 0; lag <= 240; lag++) {
      let s = 0;
      for (let i = 0; i + lag < d.length; i++) s += d[i]! * d[i + lag]!;
      acf.push(s / var0);
    }
    // Slow drift makes short-lag correlation high, which is not repetition. A loop or strictly
    // periodic swell shows a *second* peak near 1 after the ACF first decays (below 0.2).
    const firstZero = acf.findIndex((v) => v < 0.2);
    expect(firstZero).toBeGreaterThan(0);
    const laterPeak = Math.max(...acf.slice(firstZero));
    expect(laterPeak).toBeLessThan(0.5);
  });

  it("channels are not identical (real stereo, not duplicated mono)", () => {
    let diff = 0;
    for (let i = 0; i < SR; i++) diff += Math.abs(l[i]! - r[i]!);
    expect(diff / SR).toBeGreaterThan(0.001);
  });
});

it("precomputed calibration matches a fresh measurement (regenerate with scripts/gen-calibration.ts)", () => {
  for (const preset of ["rain", "surf"] as const) {
    const fresh = SoundscapeGenerator.measure(preset, SR, false);
    expect(SoundscapeGenerator.calibrate(preset, SR)).toBeCloseTo(fresh, 10);
  }
});
