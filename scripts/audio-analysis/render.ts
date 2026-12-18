/**
 * Renders the shipped generators (plus the engine's fade envelope) to 32-bit float
 * stereo WAV so an INDEPENDENT analyzer (scripts/independent-qa/analyze.py, numpy/scipy)
 * can check them. The generator never validates itself.
 *
 * Usage: npx tsx scripts/audio-analysis/render.ts [seconds=120]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { NoiseGenerator, type NoiseColor } from "../../src/audio/dsp/noise";
import { SoundscapeGenerator, type SoundscapePreset } from "../../src/audio/dsp/soundscape";

const seconds = Number(process.argv[2] ?? 120);
const FADE_IN = 4;
const FADE_OUT = 6;
const outDir = resolve(import.meta.dirname, "../../audio/qa/renders");
mkdirSync(outDir, { recursive: true });

function wavFloat32(l: Float32Array, r: Float32Array, sr: number): Buffer {
  const n = l.length;
  const buf = Buffer.alloc(44 + n * 8);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 8, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(3, 20); // IEEE float
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 8, 28);
  buf.writeUInt16LE(8, 32);
  buf.writeUInt16LE(32, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) {
    buf.writeFloatLE(l[i]!, 44 + i * 8);
    buf.writeFloatLE(r[i]!, 48 + i * 8);
  }
  return buf;
}

/** Same linear fade shape the engine schedules (0 → 1 over FADE_IN, 1 → 0 over FADE_OUT). */
function envelope(l: Float32Array, r: Float32Array, sr: number) {
  const n = l.length;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const g = Math.min(1, t / FADE_IN, (n / sr - t) / FADE_OUT);
    l[i]! *= Math.max(0, g);
    r[i]! *= Math.max(0, g);
  }
}

const manifest: Record<string, unknown>[] = [];
for (const sr of [44100, 48000]) {
  const n = Math.floor(sr * seconds);
  for (const color of ["white", "pink", "brown"] as NoiseColor[]) {
    const gl = new NoiseGenerator(color, sr, 101);
    const gr = new NoiseGenerator(color, sr, 101 ^ 0x9e3779b9);
    const l = new Float32Array(n);
    const r = new Float32Array(n);
    gl.fill(l);
    gr.fill(r);
    envelope(l, r, sr);
    const file = `noise-${color}-${sr}.wav`;
    writeFileSync(resolve(outDir, file), wavFloat32(l, r, sr));
    manifest.push({ file, kind: "noise", color, sampleRate: sr, seconds, fadeIn: FADE_IN, fadeOut: FADE_OUT });
  }
  for (const preset of ["rain", "surf"] as SoundscapePreset[]) {
    const g = new SoundscapeGenerator(preset, sr, 202);
    const l = new Float32Array(n);
    const r = new Float32Array(n);
    g.fill(l, r);
    envelope(l, r, sr);
    const file = `scape-${preset}-${sr}.wav`;
    writeFileSync(resolve(outDir, file), wavFloat32(l, r, sr));
    manifest.push({ file, kind: "soundscape", preset, sampleRate: sr, seconds, fadeIn: FADE_IN, fadeOut: FADE_OUT });
  }
}
writeFileSync(resolve(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`Rendered ${manifest.length} files to audio/qa/renders`);
