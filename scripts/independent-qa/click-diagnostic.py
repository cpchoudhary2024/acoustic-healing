#!/usr/bin/env python3
"""
Diagnoses a joins.py worst-sample-step failure. A click is a broadband transient: it raises the
second difference relative to the local signal amplitude. Amplitude summation of two in-phase
copies during a crossfade raises the raw step but NOT this normalised ratio.
Reports, for the same simulated joins as joins.py, the worst |Δ²x| / local-peak (5 ms windows)
at joins vs on unjoined stretches, and the time of the worst raw step inside the join.
Usage: python3 click-diagnostic.py file.m4a crossfadeSec [trials=200]
"""
import json, subprocess, sys
import numpy as np
SR = 48000
path, xf = sys.argv[1], float(sys.argv[2]); trials = int(sys.argv[3]) if len(sys.argv) > 3 else 200
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
n, d = len(x), int(xf * SR); rng = np.random.default_rng(12345)
t = np.linspace(0, 1, d)[:, None]; g_out, g_in = np.cos(t * np.pi / 2), np.sin(t * np.pi / 2)
W = int(0.005 * SR)
def ratio(seg):
    d2 = np.abs(np.diff(seg, n=2, axis=0)).max(axis=1)
    pk = np.abs(seg).max(axis=1)[1:-1]
    m = len(d2) // W * W
    d2w = d2[:m].reshape(-1, W).max(1); pkw = pk[:m].reshape(-1, W).max(1)
    return float((d2w / (pkw + 1e-9)).max())
jr, jstep_t, br = [], [], []
for _ in range(trials):
    out_start = n - d - SR; in_start = int(rng.uniform(0, max(0, n / SR - xf - 60)) * SR)
    mix = x[out_start:out_start + d] * g_out + x[in_start:in_start + d] * g_in
    jr.append(ratio(mix)); jstep_t.append(int(np.abs(np.diff(mix, axis=0)).max(1).argmax()) / SR)
for _ in range(trials):
    s0 = int(rng.uniform(0, n - d)); br.append(ratio(x[s0:s0 + d]))
res = {"file": path, "worstJoinClickRatio": round(max(jr), 5), "worstBaselineClickRatio": round(max(br), 5),
       "joinToBaseline": round(max(jr) / max(br), 3), "worstStepAtSecIntoCrossfade_median": round(float(np.median(jstep_t)), 2),
       "verdict": "no click: normalised transient within 10% of baseline" if max(jr) <= 1.10 * max(br) else "INVESTIGATE: normalised transient above baseline"}
print(json.dumps(res))
