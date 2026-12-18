import { describe, expect, it } from "vitest";
import { decodeMix, encodeMix, isMixable, mixSession, parseSavedMixes, writeSavedMixes, MAX_LAYERS, type MixLayerOption } from "@/domain/mixer";
import type { PlayableSession } from "@/domain/session";

const rec = (src: string) => ({ kind: "recording" as const, src, srcOpus: src, durationSec: 300, crossfadeSec: 6 });
const opt = (id: string, label: string): MixLayerOption => ({ id, label, category: "rain", source: rec(`/${id}.m4a`), provenanceId: `PV-${id}`, credit: { text: label, sourceUrl: "https://example.org", license: "CC0", licenseUrl: "https://example.org/l" } });
const options = new Map(["a", "b", "c", "d", "e"].map((id) => [id, opt(id, id.toUpperCase())]));
const known = new Set(options.keys());
const template = { id: "t", name: "T", source: rec("/t.m4a"), category: "fire", durationsMin: [15], defaultDurationMin: 15, continuousAllowed: true, fadeInSec: 6, fadeOutSec: 15, levelDb: 0, bright: true } as unknown as PlayableSession;

describe("mixer", () => {
  it("round-trips a mix through its share string", () => {
    const layers = [{ id: "a", gain: 0.6 }, { id: "c", gain: 0.25 }];
    expect(decodeMix(encodeMix(layers), known)).toEqual(layers);
  });

  it("drops unknown, duplicate and malformed layers, clamps gains and caps the count", () => {
    expect(decodeMix("a:2,zz:0.5,a:0.1,b:x,c:-1,d:0.5,e:0.5,b:0.3", known)).toEqual([
      { id: "a", gain: 1 }, { id: "c", gain: 0 }, { id: "d", gain: 0.5 }, { id: "e", gain: 0.5 },
    ]);
    expect(decodeMix("a:1,b:1,c:1,d:1,e:1", known)).toHaveLength(MAX_LAYERS);
    expect(decodeMix(null, known)).toEqual([]);
  });

  it("only offers single recordings in mixable categories", () => {
    expect(isMixable({ category: "rain", source: rec("/x") })).toBe(true);
    expect(isMixable({ category: "tones", source: rec("/x") })).toBe(false);
    expect(isMixable({ category: "music", source: { ...rec("/x"), tracks: [{ src: "/y", srcOpus: "/y", durationSec: 1 }] } })).toBe(false);
    expect(isMixable({ category: "noise", source: { kind: "noise", color: "brown" } })).toBe(false);
  });

  it("builds a blend with credits for every layer and headroom for layering", () => {
    const s = mixSession(template, [{ id: "a", gain: 0.5 }, { id: "b", gain: 0.3 }], options);
    expect(s.name).toBe("A + B");
    expect(s.source.kind).toBe("blend");
    expect(s.source.kind === "blend" && s.source.layers.map((l) => [l.id, l.gain])).toEqual([["a", 0.5], ["b", 0.3]]);
    expect(s.credits).toHaveLength(2);
    expect(s.levelDb).toBeLessThan(0);
    expect(s.fadeInSec).toBe(6);
  });

  it("saves and restores mixes, ignoring corrupt storage", () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    writeSavedMixes(storage, [{ name: "Night", layers: [{ id: "a", gain: 0.4 }], savedAt: 1 }]);
    expect(parseSavedMixes(storage.getItem("ah-saved-mixes"), known)).toEqual([{ name: "Night", layers: [{ id: "a", gain: 0.4 }], savedAt: 1 }]);
    mem.set("ah-saved-mixes", "{not json");
    expect(parseSavedMixes(storage.getItem("ah-saved-mixes"), known)).toEqual([]);
  });
});
