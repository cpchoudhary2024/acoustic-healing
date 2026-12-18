/**
 * Offline signal analysis used by automated audio QA.
 * Not shipped to the browser player.
 */

/** In-place iterative radix-2 FFT. `re`/`im` length must be a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n !== im.length || (n & (n - 1)) !== 0) throw new Error("fft: length must be equal powers of two");
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** Welch PSD estimate (Hann window, 50% overlap). Returns one-sided power per bin. */
export function welchPsd(signal: Float32Array | Float64Array, segment: number, sampleRate: number): { freqs: Float64Array; psd: Float64Array } {
  const hop = segment / 2;
  const win = new Float64Array(segment);
  let winPow = 0;
  for (let i = 0; i < segment; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / segment);
    winPow += win[i]! * win[i]!;
  }
  const bins = segment / 2 + 1;
  const psd = new Float64Array(bins);
  const re = new Float64Array(segment);
  const im = new Float64Array(segment);
  let count = 0;
  for (let start = 0; start + segment <= signal.length; start += hop) {
    for (let i = 0; i < segment; i++) {
      re[i] = signal[start + i]! * win[i]!;
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 0; k < bins; k++) psd[k] = psd[k]! + re[k]! * re[k]! + im[k]! * im[k]!;
    count++;
  }
  const norm = 1 / (count * winPow * sampleRate);
  for (let k = 0; k < bins; k++) psd[k] = psd[k]! * norm * (k === 0 || k === bins - 1 ? 1 : 2);
  const freqs = new Float64Array(bins);
  for (let k = 0; k < bins; k++) freqs[k] = (k * sampleRate) / segment;
  return { freqs, psd };
}

/**
 * Least-squares slope of 10·log10(PSD) against log2(f) within [fLo, fHi], in dB/octave.
 * Bins are averaged into 1/6-octave bands first so high-frequency bins don't dominate the fit.
 */
export function spectralSlopeDbPerOctave(freqs: Float64Array, psd: Float64Array, fLo: number, fHi: number): number {
  const xs: number[] = [];
  const ys: number[] = [];
  const bandsPerOct = 6;
  for (let lo = fLo; lo < fHi; lo *= 2 ** (1 / bandsPerOct)) {
    const hi = lo * 2 ** (1 / bandsPerOct);
    let sum = 0;
    let n = 0;
    for (let k = 0; k < freqs.length; k++) {
      if (freqs[k]! >= lo && freqs[k]! < hi) {
        sum += psd[k]!;
        n++;
      }
    }
    if (n === 0) continue;
    xs.push(Math.log2(Math.sqrt(lo * hi)));
    ys.push(10 * Math.log10(sum / n));
  }
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  return num / den;
}

export interface SignalStats {
  rms: number;
  peak: number;
  dcOffset: number;
  crestFactorDb: number;
  nonFinite: number;
}

export function signalStats(x: Float32Array | Float64Array): SignalStats {
  let sum = 0;
  let sumSq = 0;
  let peak = 0;
  let nonFinite = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    if (!Number.isFinite(v)) {
      nonFinite++;
      continue;
    }
    sum += v;
    sumSq += v * v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  const rms = Math.sqrt(sumSq / x.length);
  return { rms, peak, dcOffset: sum / x.length, crestFactorDb: 20 * Math.log10(peak / rms), nonFinite };
}

/** Largest absolute sample-to-sample step; a click shows up as an outlier here. */
export function maxStep(x: Float32Array | Float64Array): number {
  let m = 0;
  for (let i = 1; i < x.length; i++) m = Math.max(m, Math.abs(x[i]! - x[i - 1]!));
  return m;
}
