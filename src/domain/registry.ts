/**
 * Single loader for all registry data. Pages import from here, never from the
 * JSON files directly, so validation cannot be bypassed.
 */
import { z } from "zod";
import evidenceJson from "@data/evidence/index.json";
import claimsJson from "@data/claims/index.json";
import protocolsJson from "@data/protocols/index.json";
import taxonomyJson from "@data/taxonomy/taxonomy.json";
import signalsJson from "@data/engineering/signals.json";
import wellnessJson from "@data/wellness/environments.json";
import provenanceJson from "../../audio/registry/provenance.json";
import { fromWellness as toPlayable, type ProvenanceRecord } from "./session";
import { WellnessEnvironment } from "./wellness";
import { ClaimRecord, EngineeringSignal, EvidenceRecord, ProtocolRecord, Taxonomy } from "./schemas";
import { publishedProtocols, type Registry } from "./publication";

export const registry: Registry = {
  evidence: z.array(EvidenceRecord).parse(evidenceJson),
  claims: z.array(ClaimRecord).parse(claimsJson),
  protocols: z.array(ProtocolRecord).parse(protocolsJson),
};

export const taxonomy = Taxonomy.parse(taxonomyJson);
export const engineeringSignals = z.array(EngineeringSignal).parse(signalsJson);

export const published = publishedProtocols(registry);

export function publishedFor(protocolIds: string[]) {
  return published.filter((p) => protocolIds.includes(p.id));
}

export function findSignal(id: string) {
  return engineeringSignals.find((s) => s.id === id);
}

/** Only environments marked published are ever exposed. */
export const wellness = z.array(WellnessEnvironment).parse(wellnessJson).filter((w) => w.status === "published");

export function findWellness(id: string) {
  return wellness.find((w) => w.id === id);
}

export function wellnessFor(ids: string[]) {
  return ids.map((id) => findWellness(id)).filter((w): w is WellnessEnvironment => Boolean(w));
}

/** Quick Calm: one tap, no decisions. A short relaxation environment. */
export const QUICK_CALM_ID = "wl-calm-rain";

export const provenance = provenanceJson as ProvenanceRecord[];

/** The only way pages build playable sessions, so credits and level trims can't be skipped. */
export function playable(w: WellnessEnvironment) {
  return toPlayable(w, provenance);
}
