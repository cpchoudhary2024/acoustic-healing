#!/usr/bin/env python3
"""Render "Wind chimes": tuned tubes moved by a soft, gusting breeze.

Six aluminium-like tubes tuned to a major pentatonic scale (so no two notes clash), using
the overtone ratios of a free bar (1, 2.756, 5.404). Strikes come in clusters when a gust
passes and are softened with a rounded mallet attack, so nothing startles. A low breeze
bed sits underneath. Ten minutes, loop-ready, mastered to -24 LUFS with peaks <= -3 dBFS.

Usage: python3 scripts/composition/render-chimes.py
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48_000
SECONDS = 600
ROOT = Path.cwd()
SLUG = "wind-chimes-v1"
TUBES_MIDI = [72, 74, 76, 79, 81, 84]  # C5 D5 E5 G5 A5 C6
PARTIALS = ((1.0, 1.0, 5.5), (2.756, 0.32, 2.4), (5.404, 0.08, 0.9))  # ratio, level, decay (s)


def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def strike(midi: int, velocity: float, rng: np.random.Generator) -> np.ndarray:
    f0 = hz(midi) * (1 + rng.uniform(-0.0015, 0.0015))
    t = np.arange(int(6.5 * SR)) / SR
    out = np.zeros_like(t)
    for ratio, level, decay in PARTIALS:
        f = f0 * ratio
        if f > 7000:
            continue
        beat = 1 + 0.04 * np.sin(2 * np.pi * rng.uniform(0.4, 1.2) * t)  # slight shimmer from the tube's two modes
        out += level * beat * np.exp(-t / (decay * (1.25 if midi < 76 else 1.0))) * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28))
    attack = 0.5 - 0.5 * np.cos(np.pi * np.clip(t / 0.004, 0, 1))  # rounded mallet, no click
    return out * attack * velocity


def breeze(rng: np.random.Generator, gusts: np.ndarray) -> np.ndarray:
    n = SECONDS * SR
    noise = rng.normal(0, 1, (n, 2))
    noise = sosfilt(butter(2, [180, 1400], "bandpass", fs=SR, output="sos"), noise, axis=0)
    return noise * (0.45 + 0.55 * gusts)[:, None]


def compose(seed: int = 9100) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = SECONDS * SR
    # Gusts: a slow random envelope, periodic over the whole file so the loop joins cleanly.
    t = np.arange(n) / SR
    gusts = np.zeros(n)
    for k in range(1, 40):
        gusts += rng.normal(0, 1) / k * np.sin(2 * np.pi * k * t / SECONDS * 6 + rng.uniform(0, 6.28))
    gusts = (gusts - gusts.min()) / (gusts.max() - gusts.min())
    gusts = gusts ** 2.2

    out = np.zeros((n + 7 * SR, 2))
    pan = np.linspace(0.25, 0.75, len(TUBES_MIDI))
    when = 0.0
    last = -1
    while when < SECONDS:
        g = gusts[int(when * SR)]
        # More strikes, closer together, when the wind is up; long quiet spells when it drops.
        when += rng.exponential(0.35 + 4.0 * (1 - g))
        if when >= SECONDS or rng.random() > 0.25 + 0.75 * g:
            continue
        tube = int(rng.integers(len(TUBES_MIDI)))
        if tube == last:
            tube = (tube + int(rng.integers(1, len(TUBES_MIDI)))) % len(TUBES_MIDI)
        last = tube
        note = strike(TUBES_MIDI[tube], 0.25 + 0.55 * g * rng.random(), rng)
        i = int(when * SR)
        out[i : i + len(note), 0] += note * np.cos(pan[tube] * np.pi / 2)
        out[i : i + len(note), 1] += note * np.sin(pan[tube] * np.pi / 2)

    body = out[:n]
    body[: len(out) - n] += out[n:]  # ringing tails wrap to the start
    body += 0.3 * breeze(rng, gusts)
    body = sosfilt(butter(2, 6500, fs=SR, output="sos"), body, axis=0)
    body -= body.mean(axis=0)
    return body


def lufs(path: Path) -> tuple[float, float]:
    log = subprocess.run(["ffmpeg", "-nostats", "-i", str(path), "-af", "ebur128=peak=sample", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", log)[-1])


def write_wav(path: Path, audio: np.ndarray) -> None:
    """24-bit stereo WAV via ffmpeg, from float samples."""
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_s24le", str(path)], input=audio.astype("<f4").tobytes(), check=True)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    audio = compose()
    audio *= 10 ** (-12 / 20) / np.max(np.abs(audio))
    masters = ROOT / "audio/masters/chimes"
    masters.mkdir(parents=True, exist_ok=True)
    master = masters / f"{SLUG}.wav"
    with tempfile.TemporaryDirectory() as tmp:
        probe = Path(tmp) / "probe.wav"
        write_wav(probe, audio)
        loudness, peak = lufs(probe)
    gain_db = min(-24 - loudness, -3.6 - peak)
    audio *= 10 ** (gain_db / 20)
    write_wav(master, audio)
    final_lufs, final_peak = lufs(master)

    out_dir = ROOT / "public/audio/chimes"
    out_dir.mkdir(parents=True, exist_ok=True)
    m4a, webm = out_dir / f"{SLUG}.m4a", out_dir / f"{SLUG}.webm"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(master), "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(m4a)], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(master), "-c:a", "libopus", "-b:a", "96k", str(webm)], check=True)
    print(json.dumps({"lufs": final_lufs, "peakDbfs": final_peak, "gainDb": round(gain_db, 2),
                      "masterSha256": sha256(master), "deliverySha256": sha256(m4a)}, indent=2))


if __name__ == "__main__":
    main()
