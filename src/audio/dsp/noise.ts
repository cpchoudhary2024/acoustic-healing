/**
 * Procedural broadband noise generators. Pure, allocation-free per sample, shared verbatim by the
 * AudioWorklet and the unit tests so what is tested is what is played.
 *
 * Signal definitions (w[n] = uniform white noise in [-1, 1)):
 *   white:  x[n] = w[n]                                  PSD ~ f^0   (0 dB/oct)
 *   pink:   Kellet "refined" 7-pole filter bank on w[n]  PSD ~ f^-1  (-3 dB/oct)
 *   brown:  y[n] = a*y[n-1] + w[n], a = 1 - 2π·f_leak/fs PSD ~ f^-2  (-6 dB/oct)
 * All colors then pass a one-pole DC blocker. Brown uses a higher corner
 * (BROWN_HP_HZ) as low-frequency protection against useless subsonic energy.
 *
 * Each generator is scaled by a constant measured once at construction from a
 * separate calibration PRNG, so output level is fixed (no adaptive gain that
 * could drift or pump during long sessions).
 */

export type NoiseColor = "white" | "pink" | "brown";

/** Nominal output RMS in dBFS. Digital level only; not acoustic SPL. */
export const NOMINAL_RMS_DBFS = -20;
export const NOMINAL_RMS = 10 ** (NOMINAL_RMS_DBFS / 20);

const DC_BLOCK_HZ = 5;
const BROWN_HP_HZ = 20;
const BROWN_LEAK_HZ = 2;
const CALIBRATION_SAMPLES = 1 << 18;
const CALIBRATION_SEED = 0x5eed;
const HARD_LIMIT = 0.99;

/**
 * xoshiro128** PRNG. Period 2^128 - 1, so no repetition is possible within any
 * realistic session (a 32-bit generator would cycle after ~12 h at 48 kHz stereo).
 */
export class Xoshiro128 {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(seed: number) {
    // SplitMix32 to expand the seed into a non-zero 128-bit state.
    let s = seed >>> 0;
    const next = () => {
      s = (s + 0x9e3779b9) >>> 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
      return (z ^ (z >>> 16)) >>> 0;
    };
    this.a = next();
    this.b = next();
    this.c = next();
    this.d = next();
    if ((this.a | this.b | this.c | this.d) === 0) this.a = 1;
  }

  /** Uniform in [0, 2^32). */
  nextUint32(): number {
    const result = Math.imul(rotl(Math.imul(this.b, 5) >>> 0, 7), 9) >>> 0;
    const t = (this.b << 9) >>> 0;
    this.c ^= this.a;
    this.d ^= this.b;
    this.b ^= this.c;
    this.a ^= this.d;
    this.c ^= t;
    this.d = rotl(this.d, 11);
    return result;
  }

  /** Uniform in [-1, 1). */
  nextBipolar(): number {
    return this.nextUint32() / 2147483648 - 1;
  }
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/**
 * 2nd-order Butterworth high-pass (RBJ cookbook biquad, transposed direct form II).
 * Cascaded twice (4th order, 24 dB/oct) to remove useless subsonic energy that a
 * one-pole blocker cannot remove from 1/f and 1/f² spectra (found by independent QA).
 */
export class BiquadHighpass {
  private readonly b0: number;
  private readonly b1: number;
  private readonly b2: number;
  private readonly a1: number;
  private readonly a2: number;
  private z1 = 0;
  private z2 = 0;
  constructor(cornerHz: number, sampleRate: number, q = Math.SQRT1_2) {
    const w = (2 * Math.PI * cornerHz) / sampleRate;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = (1 + cos) / 2 / a0;
    this.b1 = -(1 + cos) / a0;
    this.b2 = (1 + cos) / 2 / a0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  next(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

/** Subsonic protection corner for pink/brown (Hz). Below the audible band's useful floor. */
export const SUBSONIC_HP_HZ = 20;

function onePoleCoeff(cornerHz: number, sampleRate: number): number {
  return Math.exp((-2 * Math.PI * cornerHz) / sampleRate);
}

/** Unscaled per-sample colored-noise core. */
class ColorCore {
  private readonly prng: Xoshiro128;
  // Kellet pink state
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;
  private b3 = 0;
  private b4 = 0;
  private b5 = 0;
  private b6 = 0;
  // brown state
  private brown = 0;
  private readonly leak: number;
  // DC blocker state
  private dcX = 0;
  private dcY = 0;
  private readonly dcR: number;
  private readonly hp1: BiquadHighpass | null;
  private readonly hp2: BiquadHighpass | null;

  constructor(
    private readonly color: NoiseColor,
    sampleRate: number,
    seed: number,
  ) {
    this.prng = new Xoshiro128(seed);
    this.leak = onePoleCoeff(BROWN_LEAK_HZ, sampleRate);
    this.dcR = onePoleCoeff(color === "brown" ? BROWN_HP_HZ : DC_BLOCK_HZ, sampleRate);
    const steep = color !== "white";
    this.hp1 = steep ? new BiquadHighpass(SUBSONIC_HP_HZ, sampleRate) : null;
    this.hp2 = steep ? new BiquadHighpass(SUBSONIC_HP_HZ, sampleRate) : null;
  }

  next(): number {
    const w = this.prng.nextBipolar();
    let x: number;
    switch (this.color) {
      case "white":
        x = w;
        break;
      case "pink":
        // Paul Kellet's refined pink filter (music-dsp archive). Error < ±0.05 dB above ~9 Hz at 44.1 kHz;
        // accuracy at other rates is verified by tests/audio/noise.test.ts rather than assumed.
        this.b0 = 0.99886 * this.b0 + w * 0.0555179;
        this.b1 = 0.99332 * this.b1 + w * 0.0750759;
        this.b2 = 0.969 * this.b2 + w * 0.153852;
        this.b3 = 0.8665 * this.b3 + w * 0.3104856;
        this.b4 = 0.55 * this.b4 + w * 0.5329522;
        this.b5 = -0.7616 * this.b5 - w * 0.016898;
        x = this.b0 + this.b1 + this.b2 + this.b3 + this.b4 + this.b5 + this.b6 + w * 0.5362;
        this.b6 = w * 0.115926;
        break;
      case "brown":
        this.brown = this.leak * this.brown + w;
        x = this.brown;
        break;
    }
    // One-pole DC blocker: y[n] = x[n] - x[n-1] + R*y[n-1]
    const y = x - this.dcX + this.dcR * this.dcY;
    this.dcX = x;
    this.dcY = y;
    return this.hp1 && this.hp2 ? this.hp2.next(this.hp1.next(y)) : y;
  }
}

export class NoiseGenerator {
  private readonly core: ColorCore;
  readonly scale: number;
  /** Count of samples that hit the hard limiter; should stay 0 at nominal level. */
  clipCount = 0;

  constructor(color: NoiseColor, sampleRate: number, seed: number) {
    this.core = new ColorCore(color, sampleRate, seed);
    this.scale = NoiseGenerator.calibrate(color, sampleRate);
  }

  /** Fixed per-(color, sampleRate) gain so output RMS ≈ NOMINAL_RMS. Deterministic. */
  static calibrate(color: NoiseColor, sampleRate: number): number {
    const cal = new ColorCore(color, sampleRate, CALIBRATION_SEED);
    const warmup = Math.ceil(sampleRate); // let low-frequency state settle
    for (let i = 0; i < warmup; i++) cal.next();
    let sumSq = 0;
    for (let i = 0; i < CALIBRATION_SAMPLES; i++) {
      const v = cal.next();
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / CALIBRATION_SAMPLES);
    return NOMINAL_RMS / rms;
  }

  next(): number {
    const v = this.core.next() * this.scale;
    if (v > HARD_LIMIT || v < -HARD_LIMIT) {
      this.clipCount++;
      return v > 0 ? HARD_LIMIT : -HARD_LIMIT;
    }
    return v;
  }

  fill(out: Float32Array): void {
    for (let i = 0; i < out.length; i++) out[i] = this.next();
  }
}
