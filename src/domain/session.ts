/**
 * View model for anything playable. Built only from registry records, so pages never
 * hold their own copies of durations, fades or sources.
 */
import type { SourceSpec } from "@/audio/source";
import type { WellnessEnvironment } from "./wellness";

export type SessionLane = "wellness" | "experimental" | "clinical-support" | "engineering";

export interface PlayableSession {
  id: string;
  name: string;
  purpose: string;
  description: string;
  lane: SessionLane;
  originLabel: string;
  deliveryLabel: string;
  durationsMin: number[];
  defaultDurationMin: number;
  continuousAllowed: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  source: SourceSpec;
  bright: boolean;
  /** Loudness-matching trim (dB, ≤ 0). */
  levelDb: number;
  category: WellnessEnvironment["category"];
  /** Attribution line for recorded sources (required by CC BY / CC BY-SA). */
  credits?: { text: string; sourceUrl: string; license: string; licenseUrl: string }[];
  credit?: { text: string; sourceUrl: string; license: string; licenseUrl: string };
}

const ORIGIN: Record<WellnessEnvironment["origin"], string> = {
  "procedural-noise": "Generated live on your device",
  "synthesized-soundscape": "Synthesized on your device (not a field recording)",
  "licensed-recording": "Real field recording (Creative Commons)",
  "music-recording": "Recorded music (original, public domain or Creative Commons)",
};

const DELIVERY: Record<WellnessEnvironment["delivery"], string> = {
  either: "Headphones or speakers",
  headphones: "Headphones needed",
  speakers: "Speakers recommended",
};

export interface ProvenanceRecord {
  assetId: string;
  creator: string;
  sourceName?: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  originalFilename: string;
}

export function fromWellness(w: WellnessEnvironment, provenance: ProvenanceRecord[] = []): PlayableSession {
  const pv = w.provenanceId ? provenance.find((p) => p.assetId === w.provenanceId) : undefined;
  return {
    id: w.id,
    name: w.name,
    purpose: w.purpose,
    description: w.description,
    lane: "wellness",
    originLabel: w.provenanceId?.startsWith("PV-original-") ? "Original synthesized composition" : ORIGIN[w.origin],
    deliveryLabel: DELIVERY[w.delivery],
    durationsMin: [...w.durationsMin].sort((a, b) => a - b),
    defaultDurationMin: w.defaultDurationMin,
    continuousAllowed: w.continuousAllowed,
    fadeInSec: w.fadeInSeconds,
    fadeOutSec: w.fadeOutSeconds,
    source: w.source,
    bright: w.bright,
    levelDb: w.levelTrimDb,
    category: w.category,
    credits: (w.source.kind === "blend" ? w.source.layers.map(l => provenance.find(p => p.assetId === l.provenanceId)) : [pv]).filter((p): p is ProvenanceRecord => !!p).map(p => ({ text: (p.assetId.startsWith("PV-original-") ? "Original composition, made for Acoustic Healing" : `${p.creator}, via ${p.sourceName ?? "the source archive"}`), sourceUrl: p.sourceUrl, license: p.license, licenseUrl: p.licenseUrl })),
    ...(pv
      ? { credit: { text: (pv.assetId.startsWith("PV-original-") ? "Original composition, made for Acoustic Healing" : `${pv.creator}, via ${pv.sourceName ?? "the source archive"}`), sourceUrl: pv.sourceUrl, license: pv.license, licenseUrl: pv.licenseUrl } }
      : {}),
  };
}

export function durationSummary(s: Pick<PlayableSession, "durationsMin" | "continuousAllowed">): string {
  const min = s.durationsMin[0];
  const max = s.durationsMin.at(-1);
  const range = min === max ? `${min} min` : `${min}–${max} min`;
  return s.continuousAllowed ? `${range}, or until you stop it` : range;
}

/** People who report sound sensitivity see softer sounds first. Order only; nothing is hidden. */
export function orderForComfort<T extends { bright: boolean }>(items: T[], soundSensitive: boolean | null): T[] {
  if (!soundSensitive) return items;
  return [...items].sort((a, b) => Number(a.bright) - Number(b.bright));
}
