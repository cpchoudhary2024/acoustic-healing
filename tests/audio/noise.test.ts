import { describe, expect, it } from "vitest";
import { NOMINAL_RMS, NoiseGenerator, Xoshiro128, type NoiseColor } from "@/audio/dsp/noise";
import { signalStats, spectralSlopeDbPerOctave, welchPsd } from "@/audio/dsp/analysis";

const SAMPLE_RATES = [44100, 48000];
const SECONDS = 20;

function render(color: NoiseColor, sampleRate: number, seed = 1234, seconds = SECONDS) {
  const g = new NoiseGenerator(color, sampleRate, seed);
  const skip = sampleRate; // discard 1 s so filter state has settled
  for (let i = 0; i < skip; i++) g.next();
  const out = new Float32Array(Math.floor(sampleRate * seconds));
  g.fill(out);
  return { out, gen: g };
}

/** Target spectral slopes and tolerances for each noise colour. */
const targets: Record<NoiseColor, { slope: number; tol: number; band: [number, number] }> = {
  white: { slope: 0, tol: 0.3, band: [50, 16000] },
  pink: { slope: -3.01, tol: 0.4, band: [50, 12000] },
  brown: { slope: -6.02, tol: 0.5, band: [100, 8000] },
};

describe.each(SAMPLE_RATES)("noise generators at %i Hz", (sampleRate) => {
  describe.each(["white", "pink", "brown"] as const)("%s", (color) => {
    const { out, gen } = render(color, sampleRate);

    it("matches the target spectral slope", () => {
      const { freqs, psd } = welchPsd(out, 8192, sampleRate);
      const t = targets[color];
      const slope = spectralSlopeDbPerOctave(freqs, psd, t.band[0], t.band[1]);
      expect(Math.abs(slope - t.slope)).toBeLessThan(t.tol);
    });

    it("has no clipping, no NaN/Inf, negligible DC, and nominal RMS", () => {
      const s = signalStats(out);
      expect(gen.clipCount).toBe(0);
      expect(s.nonFinite).toBe(0);
      expect(s.peak).toBeLessThan(0.5); // ≥ 6 dB headroom below full scale
      expect(Math.abs(s.dcOffset)).toBeLessThan(0.005);
      const rmsDbError = 20 * Math.log10(s.rms / NOMINAL_RMS);
      expect(Math.abs(rmsDbError)).toBeLessThan(1);
    });

    it("keeps RMS stable over time (no drift or pumping)", () => {
      const block = sampleRate; // 1-second blocks
      const levels: number[] = [];
      for (let i = 0; i + block <= out.length; i += block) levels.push(signalStats(out.subarray(i, i + block)).rms);
      const db = levels.map((l) => 20 * Math.log10(l));
      const spread = Math.max(...db) - Math.min(...db);
      // Short-term level variance is inherent to 1/f and 1/f² spectra (more energy in slow
      // components), so tolerance is per color. A fixed-gain generator cannot pump; this guards drift.
      const maxSpreadDb: Record<NoiseColor, number> = { white: 0.5, pink: 1.5, brown: 3 };
      expect(spread).toBeLessThan(maxSpreadDb[color]);
    });
  });
});

describe("determinism and channel independence", () => {
  it("same seed yields identical output (research reproducibility)", () => {
    const a = render("pink", 48000, 99, 1).out;
    const b = render("pink", 48000, 99, 1).out;
    expect(a).toEqual(b);
  });

  it("different seeds are decorrelated (independent L/R channels)", () => {
    const l = render("white", 48000, 1, 2).out;
    const r = render("white", 48000, 2, 2).out;
    let num = 0;
    let dl = 0;
    let dr = 0;
    for (let i = 0; i < l.length; i++) {
      num += l[i]! * r[i]!;
      dl += l[i]! ** 2;
      dr += r[i]! ** 2;
    }
    expect(Math.abs(num / Math.sqrt(dl * dr))).toBeLessThan(0.01);
  });

  it("calibration is deterministic per color and rate", () => {
    expect(NoiseGenerator.calibrate("brown", 48000)).toBe(NoiseGenerator.calibrate("brown", 48000));
  });

  it("PRNG output is uniform over [-1, 1)", () => {
    const p = new Xoshiro128(7);
    let min = 1;
    let max = -1;
    let sum = 0;
    const n = 200_000;
    for (let i = 0; i < n; i++) {
      const v = p.nextBipolar();
      min = Math.min(min, v);
      max = Math.max(max, v);
      sum += v;
    }
    expect(min).toBeGreaterThanOrEqual(-1);
    expect(max).toBeLessThan(1);
    expect(Math.abs(sum / n)).toBeLessThan(0.01);
  });
});
