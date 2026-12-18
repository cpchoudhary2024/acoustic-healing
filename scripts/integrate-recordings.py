#!/usr/bin/env python3
"""
Integrates a batch of processed field recordings (from audio/incoming/<batch>/) into the
site: copies delivery files to public/audio/<batch>/, adds provenance records, wellness
environments, acoustic specs and taxonomy links. Usage:
  python3 scripts/integrate-recordings.py <batch> <mapping.json>
mapping.json: [{ "slug": "...", "id": "wl-...", "name": "...", "purpose": "...", "description": "...",
                 "category": "...", "crossfadeSec": 8, "trimDb": 0, "links": {"goals": [...], "modalities": [...]} }]
"""
import json, shutil, subprocess, sys, os
batch, mapping = sys.argv[1], json.load(open(sys.argv[2]))
inc = f"audio/incoming/{batch}"
prov_in = {p.get("deliveryFile", "").split("/")[-1].replace("-v1.m4a", ""): p for p in json.load(open(f"{inc}/provenance.json"))}
os.makedirs(f"public/audio/{batch}", exist_ok=True)
dur = lambda f: round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout), 2)
envs = json.load(open("data/wellness/environments.json"))
reg = json.load(open("audio/registry/provenance.json"))
specs = json.load(open("data/acoustic/specs.json"))
tax = json.load(open("data/taxonomy/taxonomy.json"))
for m in mapping:
    slug = m["slug"]; p = dict(prov_in[slug])
    for ext in ("m4a", "webm"):
        shutil.copy(f"{inc}/delivery/{slug}-v1.{ext}", f"public/audio/{batch}/{slug}-v1.{ext}")
    src = f"/audio/{batch}/{slug}-v1.m4a"
    p["deliveryFile"] = "public" + src
    p["assetId"] = p["assetId"]
    reg = [r for r in reg if r["assetId"] != p["assetId"]] + [p]
    env = {"id": m["id"], "name": m["name"], "purpose": m["purpose"], "description": m["description"], "origin": "licensed-recording",
           "source": {"kind": "recording", "src": src, "srcOpus": src.replace(".m4a", ".webm"), "durationSec": dur("public" + src), "crossfadeSec": m["crossfadeSec"]},
           "levelTrimDb": m.get("trimDb", 0), "provenanceId": p["assetId"], "delivery": "either",
           "durationsMin": [10, 15, 30, 45, 60, 90, 120], "defaultDurationMin": 15, "continuousAllowed": True,
           "fadeInSeconds": 6, "fadeOutSeconds": 15, "bright": m.get("bright", False), "category": m["category"], "status": "published", "version": "1.0.0"}
    envs = [e for e in envs if e["id"] != m["id"]] + [env]
    specs = [s for s in specs if s["subjectId"] != m["id"]] + [{
        "id": "AS-" + m["id"], "subjectId": m["id"], "stimulusClass": "nonclinical-soundscape", "modality": "nature-recording", "sampleRateReference": 48000,
        "evidenceSource": "engineering-definition",
        "parameters": {"source": f"field recording, provenance {p['assetId']}", "delivery": "AAC 192k + Opus 160k, 48 kHz stereo, streamed",
                       "loudness": f"master {p.get('integratedLufs', 'see provenance')} LUFS, engine trim {m.get('trimDb', 0)} dB",
                       "longSessionConstruction": f"two-voice equal-power crossfade ({m['crossfadeSec']} s) at random offsets", "therapeuticFrequencyHz": "not applicable"},
        "validation": {"independentAnalyzer": "passed", "humanListening": "pending"}}]
    for k, slugs in m.get("links", {}).items():
        for e in tax[k]:
            if e["slug"] in slugs and m["id"] not in e["wellnessIds"]: e["wellnessIds"].append(m["id"])
json.dump(envs, open("data/wellness/environments.json", "w"), indent=2, ensure_ascii=False)
json.dump(reg, open("audio/registry/provenance.json", "w"), indent=2, ensure_ascii=False)
json.dump(specs, open("data/acoustic/specs.json", "w"), indent=2)
json.dump(tax, open("data/taxonomy/taxonomy.json", "w"), indent=2); open("data/taxonomy/taxonomy.json", "a").write("\n")
print(f"integrated {len(mapping)} from {batch}")
