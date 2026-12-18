/**
 * Procedural nature-like soundscapes. These are *synthesized* textures, labelled as such in the UI.
 * They are not field recordings.
 *
 * Seam-free by construction: every layer is generated continuously from a
 * 2^128-period PRNG, and events are placed by a Poisson process with bounded,
 * randomized parameters, so there are no loop points and no fixed repetition interval.
 *
 * Level: each preset is scaled by a constant calibrated once (like NoiseGenerator),
 * then all slow modulation stays within a bounded range, so there are no sudden jumps.
 */
import { BiquadHighpass, NOMINAL_RMS, Xoshiro128 } from "./noise";
import { DEFAULT_ENVIRONMENT, DEFAULT_MIX, clampMix, type EnvironmentState, type EnvironmentMix } from "../environment";
import { SOUNDSCAPE_SCALES } from "./calibration.generated";

export type SoundscapePreset = "rain" | "surf";

const HARD_LIMIT = 0.99;
const CALIBRATION_SECONDS = 120;

function onePole(cornerHz: number, sr: number) {
  return Math.exp((-2 * Math.PI * cornerHz) / sr);
}

/** Slow bounded random walk in [lo, hi], used for gentle intensity drift. */
class SlowDrift {
  private v: number;
  private target: number;
  private readonly coeff: number;
  private countdown = 0;
  constructor(
    private readonly rng: Xoshiro128,
    private readonly lo: number,
    private readonly hi: number,
    timeConstSec: number,
    private readonly sr: number,
  ) {
    this.v = (lo + hi) / 2;
    this.target = this.v;
    this.coeff = Math.exp(-1 / (timeConstSec * sr));
  }
  next(): number {
    if (--this.countdown <= 0) {
      this.target = this.lo + ((this.rng.nextBipolar() + 1) / 2) * (this.hi - this.lo);
      // New target every 5–15 s: irregular, so no periodic swell.
      this.countdown = Math.floor(this.sr * (5 + 5 * (this.rng.nextBipolar() + 1)));
    }
    this.v = this.target + (this.v - this.target) * this.coeff;
    return this.v;
  }
}

interface StereoCore {
  /** Writes one stereo frame into out[0], out[1]. */
  frame(out: [number, number]): void;
  readonly state: EnvironmentState;
  mix: EnvironmentMix;
}

/** Rain: softened broadband bed plus sparse droplet transients at random times and positions. */
class RainCore implements StereoCore {
  readonly state = { ...DEFAULT_ENVIRONMENT };
  mix = { ...DEFAULT_MIX };
  private bedMix = 1;
  private detailMix = 1;
  private readonly impactDecay: number;
  private readonly rng: Xoshiro128;
  private readonly bedL: Xoshiro128;
  private readonly bedR: Xoshiro128;
  private lpL = 0;
  private lpR = 0;
  private hpXL = 0;
  private hpYL = 0;
  private hpXR = 0;
  private hpYR = 0;
  private readonly lpA: number;
  private readonly hpR: number;
  private readonly drift: SlowDrift;
  // Up to 16 overlapping droplets
  private readonly dAmp = new Float64Array(16);
  private readonly dDecay = new Float64Array(16);
  private readonly dPan = new Float64Array(16);
  private readonly dLp = new Float64Array(16);
  private readonly eventProb: number;

  constructor(private readonly sr: number, seed: number) {
    this.impactDecay = Math.exp(-1 / (sr * 0.16));
    this.rng = new Xoshiro128(seed);
    this.bedL = new Xoshiro128(seed ^ 0x1111);
    this.bedR = new Xoshiro128(seed ^ 0x2222);
    this.lpA = onePole(5000, sr);
    this.hpR = onePole(250, sr);
    this.drift = new SlowDrift(this.rng, 0.8, 1.1, 3, sr);
    this.eventProb = 18 / sr; // mean ~18 droplets/s, Poisson
  }

  frame(out: [number, number]) {
    const g = this.drift.next();
    this.bedMix += (this.mix.bed - this.bedMix) / (this.sr * 0.08);
    this.detailMix += (this.mix.detail - this.detailMix) / (this.sr * 0.08);
    this.state.rainIntensity = Math.min(1, g / 1.1) * this.bedMix;
    this.state.leafImpact *= this.impactDecay;
    // Bed: white → one-pole lowpass (5 kHz) → one-pole highpass (250 Hz)
    const wl = this.bedL.nextBipolar();
    const wr = this.bedR.nextBipolar();
    this.lpL = wl + (this.lpL - wl) * this.lpA;
    this.lpR = wr + (this.lpR - wr) * this.lpA;
    const yl = this.lpL - this.hpXL + this.hpR * this.hpYL;
    this.hpXL = this.lpL;
    this.hpYL = yl;
    const yr = this.lpR - this.hpXR + this.hpR * this.hpYR;
    this.hpXR = this.lpR;
    this.hpYR = yr;

    // Droplets: Poisson onset, 3–15 ms exponential decay, random amplitude and pan.
    if ((this.rng.nextBipolar() + 1) / 2 < this.eventProb) {
      for (let i = 0; i < 16; i++) {
        if (this.dAmp[i]! < 1e-4) {
          const u = (this.rng.nextBipolar() + 1) / 2;
          this.state.leafImpact = this.detailMix;
          this.dAmp[i] = 0.15 + 0.5 * u * u; // mostly soft, occasionally closer
          const tau = 0.003 + 0.012 * ((this.rng.nextBipolar() + 1) / 2);
          this.dDecay[i] = Math.exp(-1 / (tau * this.sr));
          this.dPan[i] = (this.rng.nextBipolar() + 1) / 2;
          this.dLp[i] = 0;
          break;
        }
      }
    }
    let dl = 0;
    let dr = 0;
    for (let i = 0; i < 16; i++) {
      const a = this.dAmp[i]!;
      if (a < 1e-4) continue;
      // Droplet body: lightly smoothed noise so onsets are soft (no digital click).
      const n = this.rng.nextBipolar();
      this.dLp[i] = this.dLp[i]! * 0.6 + n * 0.4;
      const s = this.dLp[i]! * a;
      const p = this.dPan[i]!;
      dl += s * Math.cos((p * Math.PI) / 2);
      dr += s * Math.sin((p * Math.PI) / 2);
      this.dAmp[i] = a * this.dDecay[i]!;
    }
    out[0] = yl * g * this.bedMix + dl * 0.6 * this.detailMix;
    out[1] = yr * g * this.bedMix + dr * 0.6 * this.detailMix;
  }
}

/** Surf: low broadband bed with irregular swells (random intervals, durations, heights). */
class SurfCore implements StereoCore {
  readonly state = { ...DEFAULT_ENVIRONMENT };
  mix = { ...DEFAULT_MIX };
  private bedMix = 1;
  private detailMix = 1;
  private phaseTotal = 1;
  private readonly rng: Xoshiro128;
  private readonly nL: Xoshiro128;
  private readonly nR: Xoshiro128;
  private brownL = 0;
  private brownR = 0;
  private lpL = 0;
  private lpR = 0;
  private hpXL = 0;
  private hpYL = 0;
  private hpXR = 0;
  private hpYR = 0;
  private readonly leak: number;
  private readonly hpR: number;
  private readonly lpA: number;
  private env = 0;
  private envTarget = 0.3;
  private envCoeff: number;
  private phaseLeft = 0;
  private rising = false;
  private pan = 0.5;
  private brownScale = 1;
  private readonly hpL: [BiquadHighpass, BiquadHighpass];
  private readonly hpR2: [BiquadHighpass, BiquadHighpass];

  constructor(private readonly sr: number, seed: number) {
    this.rng = new Xoshiro128(seed);
    this.nL = new Xoshiro128(seed ^ 0x3333);
    this.nR = new Xoshiro128(seed ^ 0x4444);
    this.leak = onePole(2, sr);
    this.hpR = onePole(30, sr);
    this.lpA = onePole(2500, sr);
    this.envCoeff = Math.exp(-1 / (2 * sr));
    this.brownScale = 0.06;
    this.hpL = [new BiquadHighpass(25, sr), new BiquadHighpass(25, sr)];
    this.hpR2 = [new BiquadHighpass(25, sr), new BiquadHighpass(25, sr)];
  }

  private u() {
    return (this.rng.nextBipolar() + 1) / 2;
  }

  frame(out: [number, number]) {
    if (--this.phaseLeft <= 0) {
      this.phaseTotal = 1;
      if (this.rising) {
        // Wash out: 4–9 s decay toward a quiet floor.
        this.rising = false;
        this.envTarget = 0.45 + 0.1 * this.u();
        const t = 5 + 5 * this.u();
        this.envCoeff = Math.exp(-1 / ((t / 3) * this.sr));
        this.phaseLeft = Math.floor(t * this.sr);
      } else {
        // Next swell: 2–4.5 s rise to a random height; no fixed wave period.
        this.rising = true;
        this.envTarget = 0.75 + 0.25 * this.u();
        const t = 3 + 2.5 * this.u();
        this.envCoeff = Math.exp(-1 / ((t / 3) * this.sr));
        this.phaseLeft = Math.floor(t * this.sr);
        this.pan = 0.3 + 0.4 * this.u();
      }
    }
    this.phaseTotal = Math.max(this.phaseTotal, this.phaseLeft);
    this.bedMix += (this.mix.bed - this.bedMix) / (this.sr * 0.08);
    this.detailMix += (this.mix.detail - this.detailMix) / (this.sr * 0.08);
    this.state.waveIntensity = this.env * this.detailMix;
    this.state.wavePhase = this.rising ? 0.5 * (1 - this.phaseLeft / this.phaseTotal) : 0.5 + 0.5 * (1 - this.phaseLeft / this.phaseTotal);
    this.env = this.envTarget + (this.env - this.envTarget) * this.envCoeff;

    const wl = this.nL.nextBipolar();
    const wr = this.nR.nextBipolar();
    this.brownL = this.leak * this.brownL + wl * this.brownScale;
    this.brownR = this.leak * this.brownR + wr * this.brownScale;
    this.lpL = wl + (this.lpL - wl) * this.lpA;
    this.lpR = wr + (this.lpR - wr) * this.lpA;
    const xl = this.brownL * this.bedMix + this.lpL * this.env * this.detailMix;
    const xr = this.brownR * this.bedMix + this.lpR * this.env * this.detailMix;
    const yl = xl - this.hpXL + this.hpR * this.hpYL;
    this.hpXL = xl;
    this.hpYL = yl;
    const yr = xr - this.hpXR + this.hpR * this.hpYR;
    this.hpXR = xr;
    this.hpYR = yr;
    const pl = Math.cos((this.pan * Math.PI) / 2) * Math.SQRT2;
    const pr = Math.sin((this.pan * Math.PI) / 2) * Math.SQRT2;
    // 4th-order 25 Hz high-pass: removes subsonic rumble energy (independent QA finding).
    const sl = this.hpL[1].next(this.hpL[0].next(yl));
    const sr2 = this.hpR2[1].next(this.hpR2[0].next(yr));
    out[0] = sl * (0.6 + 0.4 * pl);
    out[1] = sr2 * (0.6 + 0.4 * pr);
  }
}

function makeCore(preset: SoundscapePreset, sr: number, seed: number): StereoCore {
  return preset === "rain" ? new RainCore(sr, seed) : new SurfCore(sr, seed);
}

const scaleCache = new Map<string, number>();

export class SoundscapeGenerator {
  private readonly core: StereoCore;
  readonly scale: number;
  clipCount = 0;
  private readonly frameBuf: [number, number] = [0, 0];

  constructor(preset: SoundscapePreset, sampleRate: number, seed: number) {
    this.core = makeCore(preset, sampleRate, seed);
    this.scale = SoundscapeGenerator.calibrate(preset, sampleRate);
  }

  get environment(): EnvironmentState { return this.core.state; }

  setMix(mix: EnvironmentMix) { this.core.mix = { bed: clampMix(mix.bed), detail: clampMix(mix.detail) }; }

  /** Fixed gain so long-term RMS ≈ NOMINAL_RMS. Deterministic per (preset, rate). */
  static calibrate(preset: SoundscapePreset, sr: number): number {
    return SoundscapeGenerator.measure(preset, sr, true);
  }

  /**
   * Precomputed values (calibration.generated.ts) are used for common rates so the
   * audio thread doesn't spend ~0.4 s calibrating. Other rates are measured at runtime.
   */
  static measure(preset: SoundscapePreset, sr: number, useCache: boolean): number {
    const key = `${preset}@${sr}`;
    if (!useCache) return SoundscapeGenerator.run(preset, sr);
    const hit = scaleCache.get(key) ?? SOUNDSCAPE_SCALES[key];
    if (hit !== undefined) return hit;
    const v = SoundscapeGenerator.run(preset, sr);
    scaleCache.set(key, v);
    return v;
  }

  private static run(preset: SoundscapePreset, sr: number): number {
    const core = makeCore(preset, sr, 0x5eed);
    const f: [number, number] = [0, 0];
    for (let i = 0; i < sr * 2; i++) core.frame(f);
    let ss = 0;
    const n = Math.floor(sr * CALIBRATION_SECONDS);
    for (let i = 0; i < n; i++) {
      core.frame(f);
      ss += f[0] * f[0] + f[1] * f[1];
    }
    return NOMINAL_RMS / Math.sqrt(ss / (2 * n));
  }

  fill(left: Float32Array, right: Float32Array) {
    const f = this.frameBuf;
    for (let i = 0; i < left.length; i++) {
      this.core.frame(f);
      left[i] = this.limit(f[0] * this.scale);
      right[i] = this.limit(f[1] * this.scale);
    }
  }

  private limit(v: number) {
    if (v > HARD_LIMIT || v < -HARD_LIMIT) {
      this.clipCount++;
      return v > 0 ? HARD_LIMIT : -HARD_LIMIT;
    }
    return v;
  }
}
