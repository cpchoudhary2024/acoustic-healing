#!/usr/bin/env python3
"""
Independent acoustic QA (Acoustic Quality Mandate: "the generator must not validate itself").

Separate implementation from the TypeScript generators and from src/audio/dsp/analysis.ts:
numpy + scipy only, reading rendered WAV files. Writes audio/qa/report.json and exits
non-zero on any failure.

Checks per file: PSD (Welch) and spectral slope, bandwidth edges, DC, peak, RMS,
crest factor, clipping, click/discontinuity detection, fade-in/out behaviour,
long-term level drift (stationarity), stereo correlation, sample-rate header.
"""
import json, sys, pathlib
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
RENDERS = ROOT / "audio/qa/renders"
TARGET_SLOPE = {"white": (0.0, 0.35), "pink": (-3.01, 0.45), "brown": (-6.02, 0.6)}
SLOPE_BAND = {"white": (50, 16000), "pink": (50, 12000), "brown": (100, 8000)}


def db(x): return 20 * np.log10(np.maximum(x, 1e-12))


def slope_db_per_octave(f, p, lo, hi):
    # Average into 1/6-octave bands, then least squares in log2(f)
    edges = lo * 2 ** (np.arange(0, np.log2(hi / lo) * 6 + 1) / 6)
    xs, ys = [], []
    for a, b in zip(edges[:-1], edges[1:]):
        m = (f >= a) & (f < b)
        if m.any():
            xs.append(np.log2(np.sqrt(a * b))); ys.append(10 * np.log10(p[m].mean()))
    return float(np.polyfit(xs, ys, 1)[0])


def a_weight_db(f):
    # IEC 61672 A-weighting magnitude (dB); used only for perceptual proxies.
    f = np.maximum(f, 1e-3); f2 = f ** 2
    ra = (12194 ** 2 * f2 ** 2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2))
    return 20 * np.log10(ra) + 2.0


def comfort_proxies(x, sr, f, p):
    """Objective listening proxies. They flag candidates for human attention; they do not replace listening."""
    pa = p * 10 ** (a_weight_db(f) / 10)
    tot = pa.sum()
    out = {
        "a_weighted_centroid_hz": round(float((f * pa).sum() / tot), 0),
        "a_weighted_share_4k_16k_pct": round(float(100 * pa[(f >= 4000) & (f <= 16000)].sum() / tot), 1),
        "share_20_120hz_pct_unweighted": round(float(100 * p[(f >= 20) & (f <= 120)].sum() / p.sum()), 1),
    }
    fr = int(0.1 * sr)
    lv = np.array([db(np.sqrt(np.mean(x[i:i + fr] ** 2))) for i in range(0, len(x) - fr, fr)])
    out["level_fluctuation_100ms_std_db"] = round(float(lv.std()), 2)
    # Startle proxy: 10 ms frames > 12 dB above the running 2 s median level.
    f10 = int(0.01 * sr)
    l10 = np.array([db(np.sqrt(np.mean(x[i:i + f10] ** 2))) for i in range(0, len(x) - f10, f10)])
    med = signal.medfilt(l10, 201)
    events = int(np.sum(np.diff((l10 - med > 12).astype(int)) == 1))
    out["startle_events_per_min"] = round(events / (len(x) / sr / 60), 2)
    flags = []
    if out["a_weighted_share_4k_16k_pct"] > 45: flags.append("bright/possibly fatiguing (high A-weighted 4–16 kHz share)")
    if out["share_20_120hz_pct_unweighted"] > 60: flags.append("bass-heavy / possible boom")
    if out["level_fluctuation_100ms_std_db"] > 4: flags.append("large short-term level fluctuation")
    if out["startle_events_per_min"] > 2: flags.append("frequent sudden transients (startle risk)")
    out["flags_for_listening_panel"] = flags
    return out


def click_score(x, sr):
    # Discontinuity detector: 2nd difference vs a robust local scale (median absolute deviation).
    d2 = np.abs(np.diff(x, 2))
    mad = np.median(d2) + 1e-12
    return float(d2.max() / mad)


def analyze(path, meta):
    sr, data = wavfile.read(path)
    res = {"file": path.name, "sampleRate": int(sr), "checks": {}, "failures": []}
    fail = lambda name, msg: res["failures"].append(f"{name}: {msg}")
    if sr != meta["sampleRate"]: fail("sampleRate", f"header {sr} != expected {meta['sampleRate']}")
    if data.dtype != np.float32: fail("format", f"expected float32, got {data.dtype}")
    L, R = data[:, 0].astype(np.float64), data[:, 1].astype(np.float64)
    fi, fo = int(meta["fadeIn"] * sr), int(meta["fadeOut"] * sr)
    body = slice(fi, len(L) - fo)
    c = res["checks"]
    for ch, x in (("L", L), ("R", R)):
        xb = x[body]
        c[f"{ch}.peak_dbfs"] = round(float(db(np.abs(x).max())), 2)
        c[f"{ch}.rms_dbfs"] = round(float(db(np.sqrt(np.mean(xb ** 2)))), 2)
        c[f"{ch}.crest_db"] = round(float(db(np.abs(xb).max()) - db(np.sqrt(np.mean(xb ** 2)))), 2)
        c[f"{ch}.dc"] = float(np.mean(xb))
        c[f"{ch}.clipped_samples"] = int(np.sum(np.abs(x) >= 0.99))
        c[f"{ch}.nonfinite"] = int(np.sum(~np.isfinite(x)))
        if c[f"{ch}.peak_dbfs"] > -3: fail(f"{ch}.peak", f"{c[f'{ch}.peak_dbfs']} dBFS > -3")
        if abs(c[f"{ch}.dc"]) > 0.003: fail(f"{ch}.dc", c[f"{ch}.dc"])
        if c[f"{ch}.clipped_samples"]: fail(f"{ch}.clipping", c[f"{ch}.clipped_samples"])
        if c[f"{ch}.nonfinite"]: fail(f"{ch}.nonfinite", c[f"{ch}.nonfinite"])
        if not (-24 <= c[f"{ch}.rms_dbfs"] <= -16): fail(f"{ch}.rms", f"{c[f'{ch}.rms_dbfs']} dBFS outside nominal -20±4")
        # Stationarity: per-10 s RMS spread
        seg = int(10 * sr)
        levels = [db(np.sqrt(np.mean(xb[i:i + seg] ** 2))) for i in range(0, len(xb) - seg, seg)]
        spread = float(max(levels) - min(levels)) if levels else 0.0
        c[f"{ch}.level_spread_10s_db"] = round(spread, 2)
        lim = 1.0 if meta["kind"] == "noise" and meta.get("color") != "brown" else 3.0
        if spread > lim: fail(f"{ch}.drift", f"10 s level spread {spread:.2f} dB > {lim}")
        # Fades: start must be silent, fade-in monotone in 250 ms RMS frames, end silent.
        c[f"{ch}.first_sample_abs"] = float(abs(x[0]))
        c[f"{ch}.last_sample_abs"] = float(abs(x[-1]))
        if abs(x[0]) > 1e-4 or abs(x[-1]) > 1e-3: fail(f"{ch}.fade", "does not start/end at silence")
        hop = sr // 4
        fin = [np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, fi - hop, hop)]
        if any(b < a * 0.7 for a, b in zip(fin, fin[1:]) if a > 1e-4):
            fail(f"{ch}.fade_in", "fade-in RMS not rising smoothly")
        # Click detection during the first 100 ms of fade (signal is tiny there; any jump = click)
        early = x[: int(0.1 * sr)]
        c[f"{ch}.max_step_first_100ms"] = float(np.abs(np.diff(early)).max())
        if c[f"{ch}.max_step_first_100ms"] > 0.01: fail(f"{ch}.click_onset", c[f"{ch}.max_step_first_100ms"])
    # Stereo
    corr = float(np.corrcoef(L[body], R[body])[0, 1])
    c["stereo.correlation"] = round(corr, 4)
    if meta["kind"] == "noise" and abs(corr) > 0.02: fail("stereo", f"noise channels correlated {corr:.3f}")
    if abs(corr) > 0.98: fail("stereo", "channels effectively identical (fake stereo)")
    # Spectrum
    f, p = signal.welch(L[body], fs=sr, nperseg=8192, window="hann")
    c["spectrum.energy_below_20hz_pct"] = round(float(100 * p[f < 20].sum() / p.sum()), 3)
    c["spectrum.energy_above_16khz_pct"] = round(float(100 * p[f > 16000].sum() / p.sum()), 3)
    c["comfort"] = comfort_proxies(L[body], sr, f, p)
    if c["comfort"]["startle_events_per_min"] > 6: fail("comfort.startle", f"{c['comfort']['startle_events_per_min']} sudden transients/min")
    if meta["kind"] == "noise":
        col = meta["color"]; lo, hi = SLOPE_BAND[col]
        s = slope_db_per_octave(f, p, lo, hi); target, tol = TARGET_SLOPE[col]
        c["spectrum.slope_db_per_octave"] = round(s, 3)
        c["spectrum.slope_target"] = target
        if abs(s - target) > tol: fail("spectrum.slope", f"{s:.2f} vs {target}±{tol}")
        if c["spectrum.energy_below_20hz_pct"] > 5: fail("spectrum.subsonic", "excess energy below 20 Hz")
    else:
        # Soundscapes: no target slope, but guard against piercing highs / boom (mastering flags, not pass/fail truth).
        c["spectrum.slope_100_8k_db_per_octave"] = round(slope_db_per_octave(f, p, 100, 8000), 3)
        if c["spectrum.energy_below_20hz_pct"] > 5: fail("spectrum.subsonic", "excess energy below 20 Hz")
    return res


def main():
    manifest = json.loads((RENDERS / "manifest.json").read_text())
    report = [analyze(RENDERS / m["file"], m) for m in manifest]
    out = ROOT / "audio/qa/report.json"
    out.write_text(json.dumps({"analyzer": "independent numpy/scipy", "numpy": np.__version__, "results": report}, indent=2))
    bad = [r for r in report if r["failures"]]
    for r in report:
        cm = r["checks"].get("comfort", {})
        print(("FAIL " if r["failures"] else "PASS ") + r["file"], "; ".join(r["failures"]),
              f"| A-centroid {cm.get('a_weighted_centroid_hz')} Hz, 4–16k {cm.get('a_weighted_share_4k_16k_pct')}%, 20–120 Hz {cm.get('share_20_120hz_pct_unweighted')}%, fluct {cm.get('level_fluctuation_100ms_std_db')} dB, startle {cm.get('startle_events_per_min')}/min",
              ("FLAGS: " + "; ".join(cm["flags_for_listening_panel"])) if cm.get("flags_for_listening_panel") else "")
    print(f"{len(report) - len(bad)}/{len(report)} passed. Report: audio/qa/report.json")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
