#!/usr/bin/env python3
"""Compose and render the original comfort scores.

Each score is a ten-minute piece in five sections (intro, theme, variation, return, outro)
over a chord progression, with a phrased melody, a soft accompaniment and a sustained bed,
played by a small additive-synthesis instrument set and placed in a gentle room.

Deterministic: the same script always renders the same audio. Musical choices only; there
are no binaural differences, no rhythm meant for movement and no "special" tunings.

Usage: python3 scripts/composition/render-scores.py [slug ...]
Writes masters to audio/masters/originals, delivery files to public/audio/originals and
updates the provenance, wellness and acoustic-spec records. Run check-supportive.py after.
"""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import tempfile
import wave
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48_000
SECONDS = 600
TOP_PARTIAL_HZ = 2600  # keeps every note soft and rounded
VERSION = "v2"
ROOT = Path.cwd()

MODES = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "lydian": [0, 2, 4, 6, 7, 9, 11],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
    "aeolian": [0, 2, 3, 5, 7, 8, 10],
}


@dataclass(frozen=True)
class Score:
    slug: str
    name: str
    description: str
    key: int  # MIDI note of the tonic, in the melody's octave
    mode: str
    bpm: float
    beats: int  # beats per bar
    progression: tuple[int, ...]  # scale degrees, one chord per bar
    variation: tuple[int, ...]  # progression for the middle section
    lead: str
    accompaniment: str
    density: float  # share of beats that start a melody note in the theme


SCORES = [
    Score("velvet-horizon", "Velvet horizon", "Warm piano over slow, open chords, like the last light on the water.",
          60, "major", 56, 4, (0, 4, 5, 3), (5, 3, 0, 4), "piano", "pad", 0.32),
    Score("quiet-piano", "Quiet piano", "A simple piano melody in a slow three, with plenty of space between phrases.",
          64, "major", 60, 3, (0, 3, 5, 4), (5, 1, 3, 4), "piano", "arpeggio", 0.42),
    Score("floating-garden", "Floating garden", "Bright, airy harmony and a light music-box melody that drifts and returns.",
          67, "lydian", 62, 4, (0, 1, 0, 4), (5, 1, 3, 0), "bell", "pad", 0.3),
    Score("soft-amber", "Soft amber", "Low, dark warmth: a cello line over deep sustained chords.",
          55, "aeolian", 52, 4, (0, 5, 2, 6), (3, 0, 5, 6), "cello", "pad", 0.22),
    Score("still-blue", "Still blue", "Soft plucked notes over a slowly moving harmony, calm and clear.",
          62, "dorian", 58, 4, (0, 3, 6, 4), (3, 4, 0, 6), "pluck", "arpeggio", 0.38),
    Score("distant-lanterns", "Distant lanterns", "A gentle music-box tune with long pauses, like lights far away at night.",
          69, "major", 54, 3, (0, 5, 3, 4), (3, 4, 5, 0), "bell", "arpeggio", 0.3),
    Score("open-window", "Open window", "Wide, unhurried chords and a wandering piano line with room to breathe.",
          62, "lydian", 58, 4, (0, 4, 1, 0), (5, 4, 1, 3), "piano", "pad", 0.26),
    Score("evening-cello", "Evening cello", "A slow, singing cello melody with warm strings underneath.",
          57, "dorian", 50, 4, (0, 3, 6, 3), (6, 3, 4, 0), "cello", "pad", 0.2),
]


# --- instruments -----------------------------------------------------------------------

def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def raised(t: np.ndarray, length: float) -> np.ndarray:
    """0→1 raised-cosine ramp over `length` seconds."""
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(t / length, 0, 1))


def tone(midi: float, dur: float, instrument: str, rng: np.random.Generator) -> np.ndarray:
    """Mono note. Every partial stays below TOP_PARTIAL_HZ so the scores stay soft."""
    f0 = hz(midi)
    if instrument == "pad":
        tail = 3.0
    elif instrument == "cello":
        tail = 0.9
    else:
        tail = 4.0
    t = np.arange(int((dur + tail) * SR)) / SR
    out = np.zeros_like(t)

    if instrument in ("piano", "pluck"):
        inharm = 0.00035
        base_decay = (3.2 if instrument == "piano" else 1.4) * (1 + max(0, 60 - midi) / 24)
        for n in range(1, 9):
            f = f0 * n * np.sqrt(1 + inharm * n * n)
            if f > TOP_PARTIAL_HZ:
                break
            amp = n ** -1.6 * (0.8 if instrument == "pluck" and n > 3 else 1)
            out += amp * np.exp(-t * (1 + 0.55 * (n - 1)) / base_decay) * np.sin(2 * np.pi * f * t)
        env = raised(t, 0.018)
        damp = np.where(t > dur, np.exp(-(t - dur) / 0.6), 1.0)
        return out * env * damp

    if instrument == "bell":
        for ratio, amp, decay in ((1, 1, 2.6), (2.0, 0.32, 1.6), (3.0, 0.12, 1.0), (4.16, 0.05, 0.6)):
            f = f0 * ratio
            if f > TOP_PARTIAL_HZ:
                continue
            out += amp * np.exp(-t / decay) * np.sin(2 * np.pi * f * t)
        return out * raised(t, 0.015)

    if instrument == "cello":
        vibrato = 1 + 0.0025 * np.sin(2 * np.pi * 5.2 * t) * raised(t - 0.4, 0.6)
        phase = 2 * np.pi * f0 * np.cumsum(vibrato) / SR
        for n in range(1, 7):
            if f0 * n > TOP_PARTIAL_HZ:
                break
            out += (1 / n) * np.sin(n * phase)
        swell = raised(t, 0.45) * (1 + 0.15 * np.sin(np.pi * np.clip(t / max(dur, 0.1), 0, 1)))
        release = np.where(t > dur, np.cos(np.pi / 2 * np.clip((t - dur) / tail, 0, 1)) ** 2, 1.0)
        return out * swell * release

    # pad: four partials whose balance drifts slowly, so the colour keeps changing
    for n, amp in ((1, 1.0), (2, 0.35), (3, 0.16), (4, 0.07)):
        lfo = 1 + 0.35 * np.sin(2 * np.pi * rng.uniform(0.03, 0.08) * t + rng.uniform(0, 6.28))
        detune = 1 + rng.uniform(-0.0012, 0.0012)
        out += amp * lfo * np.sin(2 * np.pi * f0 * n * detune * t)
    attack = raised(t, 2.5)
    release = np.where(t > dur, np.cos(np.pi / 2 * np.clip((t - dur) / tail, 0, 1)) ** 2, 1.0)
    return out * attack * release


class Track:
    def __init__(self) -> None:
        self.buf = np.zeros((SECONDS * SR + 10 * SR, 2))

    def add(self, start: float, note: np.ndarray, gain: float, pan: float) -> None:
        i = int(start * SR)
        if i < 0:
            note, i = note[-i:], 0
        end = min(len(self.buf), i + len(note))
        seg = note[: end - i] * gain
        self.buf[i:end, 0] += seg * np.cos(pan * np.pi / 2)
        self.buf[i:end, 1] += seg * np.sin(pan * np.pi / 2)


# --- composition ------------------------------------------------------------------------

def compose(score: Score, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    scale = MODES[score.mode]
    beat = 60 / score.bpm
    bar = beat * score.beats
    bars = int(SECONDS / bar)

    def pitch(degree: int, octave: int = 0) -> int:
        return score.key + scale[degree % 7] + 12 * (degree // 7 + octave)

    # Form by share of the piece: intro, theme, variation, return, outro.
    edges = np.cumsum([0, 0.12, 0.3, 0.28, 0.2, 0.1]) * bars
    section = lambda b: int(np.searchsorted(edges, b, side="right") - 1)

    lead, accomp, bed, bass = Track(), Track(), Track(), Track()

    # A two-bar motif, reused and varied so the melody is recognisable.
    motif_rhythm = [2, 1, 1, 2, 2] if score.beats == 4 else [2, 1, 3]
    motif_steps = list(rng.choice([-2, -1, 1, 2, 0], size=len(motif_rhythm), p=[0.15, 0.3, 0.3, 0.15, 0.1]))

    degree = 4  # start the melody on the fifth
    for b in range(bars):
        sec = section(b)
        prog = score.variation if sec == 2 else score.progression
        chord = prog[b % len(prog)]
        t0 = b * bar
        chord_degrees = [chord, chord + 2, chord + 4]

        # Bed and bass on every chord change: long, overlapping, never silent.
        for k, d in enumerate(chord_degrees + [chord + 7]):
            bed.add(t0 - 0.5, tone(pitch(d, -1), bar + 1.5, "pad", rng), 0.028 / (1 + 0.4 * k), [0.3, 0.7, 0.45, 0.55][k])
        bass.add(t0, tone(pitch(chord, -2), bar, "pad", rng), 0.04, 0.5)

        # Accompaniment: a broken chord, except in the outermost sections.
        if score.accompaniment == "arpeggio" and sec in (1, 2, 3):
            for i, d in enumerate([chord, chord + 4, chord + 7, chord + 4][: score.beats]):
                when = t0 + i * beat + rng.normal(0, 0.012)
                accomp.add(when, tone(pitch(d, -1), beat * 1.8, "piano", rng), 0.07 * (1.0 if i == 0 else 0.7), 0.38)

        # Melody: phrases of two bars, a bar of rest after every phrase in the theme and return.
        density = {0: 0.1, 1: score.density, 2: score.density * 1.25, 3: score.density * 0.85, 4: 0.08}[sec]
        phrase_bar = b % 3
        if phrase_bar == 2 and sec != 2:
            continue
        octave = 1 if sec == 2 else 0
        pos = 0.0
        rhythm = motif_rhythm if rng.random() < 0.6 else list(rng.choice([1, 2, 3], size=4))
        for i, length in enumerate(rhythm):
            if pos >= score.beats:
                break
            if rng.random() < density * 2.2:
                step = motif_steps[i % len(motif_steps)] if rng.random() < 0.7 else int(rng.integers(-2, 3))
                degree = int(np.clip(degree + step, 0, 9))
                # Land on a chord tone on the first beat of the bar.
                if pos == 0:
                    degree = min(chord_degrees + [d + 7 for d in chord_degrees], key=lambda d: abs(d - degree))
                when = t0 + pos * beat + rng.normal(0, 0.015)
                velocity = 0.2 * (0.85 + 0.3 * rng.random()) * (1.1 if pos == 0 else 1.0)
                lead.add(when, tone(pitch(degree, octave), length * beat * 1.4, score.lead, rng), velocity, float(rng.uniform(0.42, 0.58)))
            pos += length

    dry = bed.buf * 0.9 + bass.buf + accomp.buf + lead.buf * (0.9 if score.lead == "cello" else 1.0)
    return master(room(dry, rng))


def room(dry: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """A soft 2.4 s room: decaying, low-passed noise, slightly different in each ear."""
    n = int(2.4 * SR)
    t = np.arange(n) / SR
    lowpass = butter(2, 3500, fs=SR, output="sos")
    wet = np.zeros_like(dry)
    for ch in range(2):
        ir = sosfilt(lowpass, rng.normal(0, 1, n)) * np.exp(-t / 0.55)
        ir[: int(0.012 * SR)] = 0
        ir /= np.sqrt(np.sum(ir**2))
        wet[:, ch] = fftconvolve(dry[:, ch], ir)[: len(dry)]
    return dry + 0.35 * wet


def master(x: np.ndarray) -> np.ndarray:
    """Fold the tail into the start so the file loops, then set a quiet, static level."""
    body = x[: SECONDS * SR].copy()
    tail = x[SECONDS * SR :]
    body[: len(tail)] += tail
    body -= body.mean(axis=0)
    body = sosfilt(butter(2, 30, "highpass", fs=SR, output="sos"), body, axis=0)
    rms = np.sqrt(np.mean(body**2))
    peak = np.max(np.abs(body))
    body *= min(10 ** (-28 / 20) / rms, 10 ** (-10 / 20) / peak)
    edge = int(0.1 * SR)
    ramp = np.sin(np.linspace(0, np.pi / 2, edge)) ** 2
    body[:edge] *= ramp[:, None]
    body[-edge:] *= ramp[::-1, None]
    assert np.isfinite(body).all()
    return body.astype(np.float32)


# --- delivery and records -----------------------------------------------------------------

def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)


def render(score: Score, index: int) -> dict:
    audio = compose(score, 7100 + index)
    masters = ROOT / "audio/masters/originals"
    delivery = ROOT / "public/audio/originals"
    masters.mkdir(parents=True, exist_ok=True)
    master_path = masters / f"{score.slug}-{VERSION}.flac"
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "render.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
        ffmpeg("-i", str(wav), "-c:a", "flac", str(master_path))
    stem = delivery / f"{score.slug}-{VERSION}"
    ffmpeg("-i", str(master_path), "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", f"{stem}.m4a")
    ffmpeg("-i", str(master_path), "-c:a", "libopus", "-b:a", "96k", f"{stem}.webm")
    for old in delivery.glob(f"{score.slug}-v1.*"):
        old.unlink()
    print(f"Rendered {score.name}", flush=True)
    return {"score": score, "master": master_path, "src": f"/audio/originals/{score.slug}-{VERSION}.m4a"}


def update_records(rendered: list[dict]) -> None:
    def load(path: str) -> list:
        return json.loads((ROOT / path).read_text())

    def save(path: str, data: list) -> None:
        (ROOT / path).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")

    provenance, environments, specs = load("audio/registry/provenance.json"), load("data/wellness/environments.json"), load("data/acoustic/specs.json")
    for r in rendered:
        s: Score = r["score"]
        asset, env_id = f"PV-original-{s.slug}", f"wl-original-{s.slug}"
        master_rel = str(r["master"].relative_to(ROOT))
        for p in provenance:
            if p["assetId"] == asset:
                p.update({
                    "originalFilename": r["master"].name, "durationSec": SECONDS, "bitDepth": 16,
                    "originalSha256": sha256(r["master"]), "masterFile": master_rel, "masterSha256": sha256(r["master"]),
                    "deliveryFile": "public" + r["src"], "processedSha256": sha256(ROOT / ("public" + r["src"])),
                    "downloadDate": "2026-12-19", "technicalQa": "pending",
                    "processing": [
                        "Original composition: five sections over a chord progression, with a phrased melody, accompaniment and sustained bed",
                        "Additive-synthesis instruments with every partial below 2.6 kHz and rounded attacks",
                        "Soft 2.4 s room, rendered before mastering; tail folded into the start for a seamless loop",
                        "Standard musical tuning; identical pitch in both channels",
                        "Static gain: RMS <= -28 dBFS, peaks <= -10 dBFS; 100 ms boundary fades",
                        "AAC 128k and Opus 96k at 48 kHz",
                    ],
                })
        for e in environments:
            if e["id"] == env_id:
                e["description"] = s.description + " An original composition."
                e["source"].update({"src": r["src"], "srcOpus": r["src"].replace(".m4a", ".webm"), "durationSec": SECONDS})
                e["version"] = "2.0.0"
        for sp in specs:
            if sp["subjectId"] == env_id:
                sp["parameters"].update({"compositionScript": "scripts/composition/render-scores.py", "durationSec": SECONDS,
                                         "mastering": "Static RMS <= -28 dBFS, peak <= -10 dBFS"})
                sp["validation"]["independentAnalyzer"] = "pending"
    save("audio/registry/provenance.json", provenance)
    save("data/wellness/environments.json", environments)
    save("data/acoustic/specs.json", specs)


if __name__ == "__main__":
    wanted = set(sys.argv[1:])
    chosen = [(i, s) for i, s in enumerate(SCORES) if not wanted or s.slug in wanted]
    update_records([render(s, i) for i, s in chosen])
