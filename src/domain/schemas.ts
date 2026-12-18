/**
 * Runtime schemas for the registries.
 *
 * These mirror `schemas/*.schema.json` (the contract) and add the stricter,
 * cross-field rules for evidence and claims. The JSON Schemas are
 * also validated directly by `scripts/validate-data.ts`, so drift between the two
 * is caught in CI.
 */
import { z } from "zod";

const isoDate = z.iso.date();

export const EvidenceTier = z.enum(["strong", "moderate", "emerging", "mechanistic", "unsupported", "evidence-against"]);
export type EvidenceTier = z.infer<typeof EvidenceTier>;

export const EvidenceRecord = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  design: z.string().min(1),
  population: z.string().min(1),
  condition: z.string().nullable().optional(),
  goal: z.string().nullable().optional(),
  intervention: z.string().min(1),
  comparator: z.string().nullable().optional(),
  parameters: z.record(z.string(), z.unknown()).optional(),
  outcomes: z.array(z.record(z.string(), z.unknown())),
  evidenceTier: EvidenceTier,
  limitations: z.array(z.string()).optional(),
  adverseEvents: z.array(z.string()).optional(),
  sources: z
    .array(z.object({ citation: z.string().min(1), doi: z.string().nullable().optional(), url: z.url() }))
    .min(1),
  lastReviewed: isoDate,
  reviewStatus: z.enum(["draft", "reviewed", "approved", "retired"]).optional(),
});
export type EvidenceRecord = z.infer<typeof EvidenceRecord>;

export const ClaimType = z.enum(["wellness", "symptom-support", "disease-treatment", "experimental"]);
export type ClaimType = z.infer<typeof ClaimType>;

export const ClaimRecord = z.object({
  id: z.string().min(1),
  approvedWording: z.string().min(1),
  claimType: ClaimType,
  population: z.string().nullable().optional(),
  outcome: z.string().optional(),
  evidenceIds: z.array(z.string()),
  limitations: z.array(z.string()).optional(),
  prohibitedWording: z.array(z.string()).optional(),
  regulatoryRisk: z.enum(["low", "medium", "high"]).optional(),
  status: z.enum(["draft", "clinical-review", "legal-review", "approved", "retired"]),
  lastReviewed: isoDate.nullable().optional(),
});
export type ClaimRecord = z.infer<typeof ClaimRecord>;

export const Delivery = z.enum(["speakers", "headphones", "either", "external-vibroacoustic-hardware"]);
export type Delivery = z.infer<typeof Delivery>;

export const ProtocolStatus = z.enum(["draft", "evidence-review", "clinical-review", "approved", "experimental", "retired"]);

export const ProtocolRecord = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  indication: z.string().min(1),
  modality: z.string().min(1),
  evidenceIds: z.array(z.string()),
  claimIds: z.array(z.string()),
  allowedDurationsMin: z.array(z.number().positive()),
  continuousAllowed: z.boolean().optional(),
  delivery: Delivery,
  parameters: z.record(z.string(), z.unknown()).optional(),
  personalizationBounds: z.record(z.string(), z.unknown()).optional(),
  contraindications: z.array(z.string()).optional(),
  cautions: z.array(z.string()).optional(),
  stopCriteria: z.array(z.string()).optional(),
  status: ProtocolStatus,
  version: z.string().optional(),
  reviewFlags: z.array(z.string()).optional(),
});
export type ProtocolRecord = z.infer<typeof ProtocolRecord>;

export const AudioAsset = z.object({
  id: z.string().min(1),
  protocolId: z.string().min(1),
  kind: z.enum(["procedural", "recorded", "hybrid", "rhythmic-cue", "binaural", "amplitude-modulated"]),
  sourceProvenance: z.string().nullable().optional(),
  license: z.string().nullable().optional(),
  sampleRate: z.number().nullable().optional(),
  dspParameters: z.record(z.string(), z.unknown()).optional(),
  masteringNotes: z.string().optional(),
  qaStatus: z.enum(["unverified", "testing", "passed", "failed"]),
  qaResults: z.record(z.string(), z.unknown()).optional(),
  version: z.string().min(1),
});
export type AudioAsset = z.infer<typeof AudioAsset>;

/** Taxonomy entries are navigation labels only. They carry no claims. */
export const TaxonomyEntry = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1),
  group: z.string().min(1),
  /** Plain-language description of the topic. Must not assert benefit. */
  summary: z.string().min(1),
  protocolIds: z.array(z.string()),
  /** General-wellness environments (no health claim). Never allowed on condition entries. */
  wellnessIds: z.array(z.string()).default([]),
});
export type TaxonomyEntry = z.infer<typeof TaxonomyEntry>;

export const Taxonomy = z.object({
  version: z.string(),
  source: z.string(),
  conditions: z.array(TaxonomyEntry),
  goals: z.array(TaxonomyEntry),
  modalities: z.array(TaxonomyEntry),
});
export type Taxonomy = z.infer<typeof Taxonomy>;

/**
 * Engineering test signals. These are NOT protocols: no indication,
 * no claim, no evidence. They exist so the engine can be QA'd end to end.
 */
export const NoiseColor = z.enum(["white", "pink", "brown"]);
export type NoiseColor = z.infer<typeof NoiseColor>;

export const EngineeringSignal = z.object({
  id: z.string().regex(/^eng-[a-z0-9-]+$/),
  label: z.string().min(1),
  generator: z.object({ type: z.literal("noise"), color: NoiseColor }),
  description: z.string().min(1),
  /** Engineering durations only; never presented as a therapeutic dose. */
  testDurationsMin: z.array(z.number().positive()).min(1),
  fadeInSeconds: z.number().min(0.5),
  fadeOutSeconds: z.number().min(0.5),
  /** Generator RMS level in dBFS at full user volume. Digital level only; not SPL. */
  nominalRmsDbfs: z.number().max(-12),
  version: z.string(),
});
export type EngineeringSignal = z.infer<typeof EngineeringSignal>;
