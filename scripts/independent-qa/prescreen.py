#!/usr/bin/env python3
"""
Technical pre-screen for field-recording candidates.
Decodes once to 48 kHz float stereo with ffmpeg, then measures objective quality
indicators. It ranks candidates for the human listening panel and does not choose
the final sound by itself.

Usage: python3 prescreen.py file1 [file2 ...]  -> JSON lines on stdout
"""
import json, subprocess, sys
import numpy as np
from scipy import signal
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from analyze import a_weight_db, db  # noqa: E402

SR = 48000


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
    return x[:, 0], x[:, 1]


def probe(path):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,sample_rate,channels,bits_per_raw_sample:format=duration", "-of", "json", path], capture_output=True, text=True).stdout)
    s = j["streams"][0]
    return {"codec": s.get("codec_name"), "sourceRate": int(s.get("sample_rate", 0)), "channels": s.get("channels"), "bits": s.get("bits_per_raw_sample"), "durationSec": round(float(j["format"]["duration"]), 1)}


def screen(path):
    info = probe(path)
    L, R = decode(path)
    m = (L + R) / 2
    one = SR
    lv = np.array([db(np.sqrt(np.mean(m[i:i + one] ** 2))) for i in range(0, len(m) - one, one)])
    f, p = signal.welch(m, fs=SR, nperseg=16384)
    pa = p * 10 ** (a_weight_db(f) / 10)
    # Hum: 50/60 Hz (and 2nd harmonic) peak over local median, in dB
    def peak_over_floor(fc):
        band = (f > fc - 6) & (f < fc + 6); near = (f > fc - 40) & (f < fc + 40) & ~band
        return float(10 * np.log10(p[band].max() / np.median(p[near])))
    hum = max(peak_over_floor(50), peak_over_floor(60), peak_over_floor(100), peak_over_floor(120))
    # Lossy-codec cutoff: highest frequency with energy within 60 dB of the 1–4 kHz level
    ref = p[(f > 1000) & (f < 4000)].mean()
    live = f[(p > ref * 1e-6)]
    cutoff = float(live.max()) if live.size else 0.0
    # Startle transients: 10 ms frames > 15 dB above the 2 s running median
    f10 = int(0.01 * SR)
    l10 = np.array([db(np.sqrt(np.mean(m[i:i + f10] ** 2))) for i in range(0, len(m) - f10, f10)])
    med = signal.medfilt(l10, 201)
    startle = int(np.sum(np.diff((l10 - med > 15).astype(int)) == 1)) / (len(m) / SR / 60)
    corr = float(np.corrcoef(L, R)[0, 1]) if np.std(R) > 0 else 1.0
    res = {
        "file": path.rsplit("/", 1)[-1], **info,
        "peakDbfs": round(float(db(np.abs(np.stack([L, R])).max())), 2),
        "clippedSamples": int(np.sum(np.abs(np.stack([L, R])) >= 0.999)),
        "rmsDbfs": round(float(db(np.sqrt(np.mean(m ** 2)))), 1),
        "noiseFloorDbfs_quietest1s": round(float(np.percentile(lv, 1)), 1),
        "levelRange_p5_p95_db": round(float(np.percentile(lv, 95) - np.percentile(lv, 5)), 1),
        "maxJump_1s_db": round(float(np.abs(np.diff(lv)).max()), 1),
        "startlePerMin": round(startle, 2),
        "humPeakDb": round(hum, 1),
        "highestLiveHz": round(cutoff),
        "lowShare_20_120_pct": round(float(100 * p[(f >= 20) & (f <= 120)].sum() / p.sum()), 1),
        "subsonic_below20_pct": round(float(100 * p[f < 20].sum() / p.sum()), 2),
        "aBright_4k_16k_pct": round(float(100 * pa[(f >= 4000) & (f <= 16000)].sum() / pa.sum()), 1),
        "stereoCorrelation": round(corr, 3),
    }
    flags = []
    if res["clippedSamples"]: flags.append("clipping")
    if res["codec"] in ("vorbis", "mp3", "opus", "aac"): flags.append("lossy source (not a master)")
    if res["channels"] == 1 or corr > 0.97: flags.append("mono / no real stereo")
    if res["sourceRate"] < 44100: flags.append("low sample rate")
    if res["highestLiveHz"] < 15000: flags.append(f"band-limited (~{res['highestLiveHz']} Hz)")
    if res["humPeakDb"] > 10: flags.append("mains hum")
    if res["startlePerMin"] > 2: flags.append("frequent sudden transients")
    if res["maxJump_1s_db"] > 8: flags.append("abrupt level jump")
    if res["subsonic_below20_pct"] > 10: flags.append("wind/handling rumble (subsonic)")
    if res["durationSec"] < 300: flags.append("short (<5 min): needs layering")
    res["flags"] = flags
    return res


if __name__ == "__main__":
    for pth in sys.argv[1:]:
        print(json.dumps(screen(pth)), flush=True)
