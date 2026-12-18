#!/usr/bin/env python3
"""
Renders the "Frequencies & tones" collection: original, locally synthesised drones and
binaural-beat beds. Reproducible (fixed seed), no third-party samples.

Every partial is snapped to a whole number of cycles in the 600 s file and every slow
swell period divides 600 s, so each file loops sample-continuously. A quiet low-passed
pink-noise floor (also made periodic) softens the pure tones. Masters to -24 LUFS,
sample peak <= -3 dBFS, then AAC 128k + Opus 96k.

Usage: python3 scripts/composition/render-tones.py
"""
import json, subprocess, hashlib, pathlib, re
import numpy as np

SR, DUR = 48000, 600
N = SR * DUR
t = np.arange(N) / SR
OUT_M = pathlib.Path("audio/masters/tones"); OUT_M.mkdir(parents=True, exist_ok=True)
OUT_P = pathlib.Path("public/audio/tones"); OUT_P.mkdir(parents=True, exist_ok=True)
snap = lambda f: round(f * DUR) / DUR  # whole cycles per file → seamless loop

def swell(period, depth, phase=0.0):
    return 1 - depth / 2 + (depth / 2) * np.cos(2 * np.pi * t / period + phase)

def periodic_pink(seed, cutoff_hz):
    """Pink-ish noise built in the frequency domain over exactly N samples → periodic, loops cleanly."""
    rng = np.random.default_rng(seed)
    k = np.arange(N // 2 + 1); f = k * SR / N
    mag = np.zeros_like(f); nz = f > 20
    mag[nz] = 1 / np.sqrt(f[nz]) / (1 + (f[nz] / cutoff_hz) ** 4)
    out = []
    for _ in range(2):
        spec = mag * np.exp(1j * rng.uniform(0, 2 * np.pi, len(f)))
        x = np.fft.irfft(spec, n=N); out.append(x / np.abs(x).max())
    return np.stack(out, 1)

DETUNE = [-0.13, -0.05, 0.0, 0.07, 0.12]  # Hz; an ensemble per partial decorrelates crossfade joins

def voice(fl, fr, amp, period, depth, phase):
    env = swell(period, depth, phase)
    rng = np.random.default_rng(int(fl * 1000))
    L = np.zeros(N); R = np.zeros(N)
    for dt in DETUNE:
        a = amp / len(DETUNE) ** 0.5
        L += a * np.sin(2 * np.pi * snap(fl + dt) * t + rng.uniform(0, 6.28))
        R += a * np.sin(2 * np.pi * snap(fr + dt) * t + rng.uniform(0, 6.28))
    return np.stack([env * L, env * R], 1)

def stack(base, ratios_amps, beat=0.0, chorus=0.04):
    periods = [40, 60, 75, 100, 120, 150]  # all divide 600 s
    sig = np.zeros((N, 2))
    for i, (r, a) in enumerate(ratios_amps):
        f = base * r
        fr = f + beat if beat else f + chorus  # binaural offset on every partial, else gentle stereo chorus
        sig += voice(f, fr, a, periods[i % len(periods)], 0.35, i * 1.3)
    return sig

TONES = [
    dict(slug="binaural-delta-2hz", id="wl-tone-deep-rest", name="Deep rest · 2 Hz binaural",
         description="A warm, low drone with a slow 2 Hz binaural beat, under a soft hush. Binaural beats are heard when each ear gets a slightly different tone, so use headphones.",
         base=110, partials=[(1, 1.0), (2, 0.5), (1.5, 0.3), (3, 0.15), (4, 0.08)], beat=2.0, noise=0.22, delivery="headphones", art="night"),
    dict(slug="binaural-theta-6hz", id="wl-tone-dream-drift", name="Dream drift · 6 Hz binaural",
         description="A soft, floating drone with a gentle 6 Hz binaural beat. Use headphones, and keep it quiet.",
         base=144, partials=[(1, 1.0), (2, 0.3), (1.5, 0.2), (2.5, 0.06)], beat=6.0, noise=0.20, delivery="headphones", art="underwater"),
    dict(slug="binaural-alpha-10hz", id="wl-tone-calm-focus", name="Calm focus · 10 Hz binaural",
         description="A clear, steady tone bed with a 10 Hz binaural beat, made for quiet concentration. Use headphones.",
         base=200, partials=[(1, 1.0), (2, 0.25), (1.5, 0.15)], beat=10.0, noise=0.08, delivery="headphones", art="lake"),
    dict(slug="drone-432", id="wl-tone-432", name="432 Hz harmonic drone",
         description="A slow, shimmering drone built on 432 Hz and its lower harmonics, with gently moving overtones. It works on speakers or headphones.",
         base=108, partials=[(1, 0.8), (2, 1.0), (3, 0.45), (4, 0.6), (6, 0.15)], beat=0.0, noise=0.07, delivery="either", art="dusk"),
    dict(slug="drone-528", id="wl-tone-528", name="528 Hz soft tone pad",
         description="A soft pad centred on 528 Hz with warm lower harmonics and a slow breathing swell. It works on speakers or headphones.",
         base=132, partials=[(1, 0.8), (2, 1.0), (3, 0.4), (4, 0.55), (6, 0.12)], beat=0.0, noise=0.07, delivery="either", art="woodland"),
    dict(slug="om-136", id="wl-tone-om", name="Om drone · 136.1 Hz",
         description="A deep, tanpura-like drone on 136.1 Hz with its fifth and octave, slowly beating like a held chant. It works on speakers or headphones.",
         base=136.1, partials=[(1, 1.0), (1.5, 0.5), (2, 0.45), (3, 0.15), (4, 0.08)], beat=0.0, noise=0.18, delivery="either", art="fire"),
]

def lufs(p):
    e = subprocess.run(["ffmpeg", "-nostats", "-i", str(p), "-af", "ebur128=peak=sample", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1])

def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", str(path)], input=pcm, check=True)

import os
ONLY = os.environ.get("ONLY")
report = json.load(open("audio/masters/tones/report.json")) if ONLY and pathlib.Path("audio/masters/tones/report.json").exists() else []
for i, d in enumerate(TONES):
    if ONLY and d["slug"] != ONLY: continue
    report = [r for r in report if r["slug"] != d["slug"]]
    x = stack(d["base"], d["partials"], d["beat"]) + d["noise"] * periodic_pink(100 + i, 900)
    x /= np.abs(x).max()
    tmp = OUT_M / f"{d['slug']}.tmp.wav"; write_wav(tmp, x * 0.5)
    I, pk = lufs(tmp); g = min(-24 - I, -3 - pk)
    m = OUT_M / f"{d['slug']}.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-af", f"volume={g:.2f}dB", "-c:a", "pcm_s24le", str(m)], check=True); tmp.unlink()
    o = OUT_P / f"{d['slug']}-v1"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(m), "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", f"{o}.m4a"], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(m), "-c:a", "libopus", "-b:a", "96k", f"{o}.webm"], check=True)
    I2, pk2 = lufs(m)
    report.append({**{k: d[k] for k in ("slug", "id", "name", "description", "delivery", "art")}, "lufs": I2, "peak": pk2,
                   "masterSha256": hashlib.sha256(m.read_bytes()).hexdigest(), "m4aSha256": hashlib.sha256(pathlib.Path(f"{o}.m4a").read_bytes()).hexdigest()})
    print(d["slug"], I2, pk2, flush=True)
json.dump(report, open("audio/masters/tones/report.json", "w"), indent=2)
