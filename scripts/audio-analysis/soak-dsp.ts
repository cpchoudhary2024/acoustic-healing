/**
 * Offline DSP soak: renders N hours of each noise color through the shipped generator
 * and checks per-minute statistics for drift, clipping, NaN/Inf and DC creep.
 * This covers numerical stability only. Browser soak (CPU, memory, battery, background)
 * still requires real devices.
 *
 * Usage: npx tsx scripts/audio-analysis/soak-dsp.ts [hours=1] [sampleRate=48000]
 */
import { NOMINAL_RMS, NoiseGenerator, type NoiseColor } from "../../src/audio/dsp/noise";

const hours = Number(process.argv[2] ?? 1);
const sr = Number(process.argv[3] ?? 48000);
const minutes = Math.round(hours * 60);
const block = new Float32Array(sr * 60);
let failed = false;

for (const color of ["white", "pink", "brown"] as NoiseColor[]) {
  const g = new NoiseGenerator(color, sr, 20260929);
  const t0 = performance.now();
  let minDb = Infinity, maxDb = -Infinity, maxDc = 0, peak = 0, bad = 0;
  for (let m = 0; m < minutes; m++) {
    g.fill(block);
    let s = 0, ss = 0;
    for (let i = 0; i < block.length; i++) {
      const v = block[i]!;
      if (!Number.isFinite(v)) bad++;
      s += v; ss += v * v;
      const a = Math.abs(v);
      if (a > peak) peak = a;
    }
    const db = 20 * Math.log10(Math.sqrt(ss / block.length) / NOMINAL_RMS);
    minDb = Math.min(minDb, db); maxDb = Math.max(maxDb, db);
    maxDc = Math.max(maxDc, Math.abs(s / block.length));
  }
  const ok = bad === 0 && g.clipCount === 0 && maxDb - minDb < 1 && maxDc < 0.002 && peak < 0.6;
  failed ||= !ok;
  console.log(
    `${ok ? "PASS" : "FAIL"} ${color.padEnd(5)} ${hours}h @${sr}: per-minute RMS ${minDb.toFixed(2)}..${maxDb.toFixed(2)} dB re nominal, ` +
      `peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS, max |DC| ${maxDc.toExponential(1)}, clips ${g.clipCount}, non-finite ${bad}, ${((performance.now() - t0) / 1000).toFixed(1)}s`,
  );
}
process.exit(failed ? 1 : 0);
