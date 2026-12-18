#!/usr/bin/env python3
"""
Independent check of recorded-environment handovers (src/audio/recorded.ts behaviour,
reimplemented here, not imported): the outgoing voice ends near the file end, the
incoming voice starts at a random offset, joined by an equal-power crossfade.
Measures loudness continuity across each join; flags dips/bumps and clicks.

Usage: python3 joins.py file.m4a crossfadeSec [trials=200]
"""
import json, subprocess, sys
import numpy as np

SR = 48000
path, xf = sys.argv[1], float(sys.argv[2])
trials = int(sys.argv[3]) if len(sys.argv) > 3 else 200
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
n, d = len(x), int(xf * SR)
rng = np.random.default_rng(12345)
t = np.linspace(0, 1, d)[:, None]
g_out, g_in = np.cos(t * np.pi / 2), np.sin(t * np.pi / 2)
frame = int(0.1 * SR)
lvl = lambda s: 20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-12)
worst_dev, worst_step, results = 0.0, 0.0, []
for _ in range(trials):
    out_start = n - d - int(1.0 * SR)                                # handover begins ~1 s before end (engine: left <= xf + 1)
    usable = max(0, (n / SR) - xf - 60)
    in_start = int(rng.uniform(0, usable) * SR)                       # engine: random offset leaving >= 60 s
    pre = x[out_start - 3 * SR: out_start]
    mix = x[out_start: out_start + d] * g_out + x[in_start: in_start + d] * g_in
    post = x[in_start + d: in_start + d + 3 * SR]
    seg = np.concatenate([pre, mix, post])
    fl = np.array([lvl(seg[i:i + frame]) for i in range(0, len(seg) - frame, frame)])
    ref = np.median(np.concatenate([fl[:30], fl[-30:]]))
    dev = float(np.max(np.abs(fl[30:-30] - ref))) if len(fl) > 60 else 0.0
    step = float(np.abs(np.diff(seg, axis=0)).max())
    worst_dev, worst_step = max(worst_dev, dev), max(worst_step, step)
    results.append(dev)
# Baseline: identical metric on UNJOINED stretches of the same recording (natural variability).
base_dev, base_step = [], 0.0
L = 6 * SR + d
for _ in range(trials):
    s0 = int(rng.uniform(0, n - L))
    seg = x[s0:s0 + L]
    fl = np.array([lvl(seg[i:i + frame]) for i in range(0, len(seg) - frame, frame)])
    ref = np.median(np.concatenate([fl[:30], fl[-30:]]))
    base_dev.append(float(np.max(np.abs(fl[30:-30] - ref))))
    base_step = max(base_step, float(np.abs(np.diff(seg, axis=0)).max()))
res = {"file": path, "crossfadeSec": xf, "trials": trials, "worstLevelDeviationDb": round(worst_dev, 2),
       "p95LevelDeviationDb": round(float(np.percentile(results, 95)), 2), "worstSampleStep": round(worst_step, 4),
       "baselineP95DeviationDb": round(float(np.percentile(base_dev, 95)), 2), "baselineWorstSampleStep": round(base_step, 4),
       # A join passes if it is no more disruptive than the recording's own natural variation.
       "pass": bool(np.percentile(results, 95) <= np.percentile(base_dev, 95) + 1.0 and worst_step <= base_step * 1.05)}
print(json.dumps(res))
sys.exit(0 if res["pass"] else 1)
