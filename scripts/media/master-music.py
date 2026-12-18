#!/usr/bin/env python3
"""Master public-domain and Creative Commons music for the library.

One resample to 48 kHz, then a static gain to -24 LUFS integrated with sample peak at or
below -3 dBFS (no limiting). Tracks with a loudness range above 15 LU are rejected.
Delivers AAC 128 kbps and Opus 96 kbps.

Usage: master-music.py <batch-dir> <slug>=<original-file> [...]
"""
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

TARGET_LUFS = -24.0
MAX_PEAK_DBFS = -3.0
MAX_LRA_LU = 15.0
OUT_DIR = "public/audio/music2"


def loudness(path: str) -> tuple[float, float, float]:
    """Integrated loudness (LUFS), loudness range (LU) and sample peak (dBFS)."""
    log = subprocess.run(
        ["ffmpeg", "-nostats", "-i", path, "-af", "ebur128=peak=sample", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    last = lambda pattern: float(re.findall(pattern, log)[-1])
    return last(r"I:\s+(-?[\d.]+) LUFS"), last(r"LRA:\s+([\d.]+) LU"), last(r"Peak:\s+(-?[\d.]+) dBFS")


def ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)


def master(batch: str, spec: str) -> dict:
    slug, original = spec.split("=", 1)
    source = f"{batch}/originals/{original}"
    integrated, lra, peak = loudness(source)
    if lra > MAX_LRA_LU:
        return {"slug": slug, "rejected": f"loudness range {lra} LU > {MAX_LRA_LU}"}

    gain = min(TARGET_LUFS - integrated, MAX_PEAK_DBFS - peak)
    wav = f"{batch}/masters/{slug}.wav"
    ffmpeg("-i", source, "-af", f"aresample=48000:filter_size=64:phase_shift=10:cutoff=0.97,volume={gain:.2f}dB",
           "-ac", "2", "-c:a", "pcm_s24le", wav)

    out = f"{OUT_DIR}/{slug}-v1"
    ffmpeg("-i", wav, "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", f"{out}.m4a")
    ffmpeg("-i", wav, "-c:a", "libopus", "-b:a", "96k", f"{out}.webm")

    final_lufs, _, final_peak = loudness(wav)
    duration = float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"{out}.m4a"]))
    return {"slug": slug, "lufs": final_lufs, "peak": final_peak, "lra": lra,
            "gainDb": round(gain, 2), "durationSec": round(duration, 2)}


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    batch_dir, specs = sys.argv[1], sys.argv[2:]
    with ThreadPoolExecutor(6) as pool:
        print(json.dumps(list(pool.map(lambda s: master(batch_dir, s), specs)), indent=2))
