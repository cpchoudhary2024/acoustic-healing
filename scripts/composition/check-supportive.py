#!/usr/bin/env python3
"""Independent delivery checks for the original scores (decoded AAC and Opus files).

Technical measurements only, not clinical evidence. On success, marks the scores'
provenance and acoustic-spec records as passed.

Step limits are relative to each file's peak: real notes have fast, legitimate movement,
so an absolute per-sample limit would reject any melody. The ceiling (0.3 of peak) sits
below the real piano recordings in the library (Satie 0.41, Chopin 0.19 of peak).
"""
import json
import subprocess
from pathlib import Path

import numpy as np

SR = 48_000
FILES = sorted(Path("public/audio/originals").glob("*-v2.*"))
CROSSFADE_SEC = 8
MAX_STEP_OF_PEAK = 0.3


def decode(path: Path) -> np.ndarray:
    data = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                          capture_output=True, check=True).stdout
    return np.frombuffer(data, dtype="<f4").reshape(-1, 2).astype(np.float64)


def high_share(x: np.ndarray) -> float:
    """Largest share of energy above 5 kHz in four 4-second windows across the file."""
    shares = []
    for start in np.linspace(10, len(x) / SR - 15, 4):
        seg = x[int(start * SR) : int((start + 4) * SR), 0]
        spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))) ** 2
        freqs = np.fft.rfftfreq(len(seg), 1 / SR)
        shares.append(float(spec[freqs > 5000].sum() / spec.sum()))
    return max(shares)


def joins(x: np.ndarray) -> tuple[float, float]:
    """Peak and largest step of equal-power loop joins at several start offsets."""
    n = CROSSFADE_SEC * SR
    t = np.linspace(0, 1, n)[:, None]
    tail = x[-n:]
    peaks, steps = [], []
    for offset in (0, 13, 38, 72):
        head = x[offset * SR : offset * SR + n]
        join = tail * np.cos(t * np.pi / 2) + head * np.sin(t * np.pi / 2)
        peaks.append(float(np.max(np.abs(join))))
        steps.append(float(np.max(np.abs(np.diff(join, axis=0)))))
    return max(peaks), max(steps)


def check(path: Path) -> dict:
    x = decode(path)
    peak = float(np.max(np.abs(x)))
    rms = float(np.sqrt(np.mean(x**2)))
    dc = x.mean(axis=0)
    step = float(np.max(np.abs(np.diff(x, axis=0))))
    highs = high_share(x)
    join_peak, join_step = joins(x)
    checks = {
        "finite": bool(np.isfinite(x).all()),
        "noClipping": peak < 0.5,
        "headroom": peak < 10 ** (-8 / 20),
        "quietRms": rms < 10 ** (-24 / 20),
        "dc": bool(np.max(np.abs(dc)) < 1e-4),
        "noAbruptSteps": step < MAX_STEP_OF_PEAK * peak,
        "restrainedHighs": highs < 0.001,
        "crossfadeHeadroom": join_peak < 0.5,
        "crossfadeNoAbruptSteps": join_step < MAX_STEP_OF_PEAK * peak,
    }
    return {
        "file": str(path), "durationSec": len(x) / SR, "peakDbfs": 20 * np.log10(peak), "rmsDbfs": 20 * np.log10(rms),
        "dc": dc.tolist(), "maxAdjacentStep": step, "stepOfPeak": step / peak, "energyAbove5kHzFraction": highs,
        "crossfadePeakDbfs": 20 * np.log10(join_peak), "checks": checks, "passed": all(checks.values()),
    }


def mark_passed() -> None:
    p = Path("audio/registry/provenance.json")
    records = json.loads(p.read_text())
    for r in records:
        if r["assetId"].startswith("PV-original-"):
            r["technicalQa"] = "passed"
            r["approvedUse"] = "production"
    p.write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n")
    p = Path("data/acoustic/specs.json")
    specs = json.loads(p.read_text())
    for s in specs:
        if s["subjectId"].startswith("wl-original-"):
            s["validation"]["independentAnalyzer"] = "passed"
    p.write_text(json.dumps(specs, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    results = []
    for f in FILES:
        r = check(f)
        results.append(r)
        failed = [k for k, ok in r["checks"].items() if not ok]
        print(f"{f.name}: {'PASS' if r['passed'] else 'FAIL ' + ', '.join(failed)}", flush=True)
    Path("audio/registry/originals-qa.json").write_text(json.dumps(results, indent=2) + "\n")
    if len(results) != 16 or not all(r["passed"] for r in results):
        raise SystemExit("Delivery QA failed")
    mark_passed()
