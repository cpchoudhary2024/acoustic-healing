/**
 * General-wellness sound environments.
 *
 * These are NOT protocols and carry NO health claim. Each one describes a sound and
 * states one purpose from a closed list of wellness phrases. The product owner
 * approved these phrases on 2026-09-29 as general-wellness wording; they still await
 * regulatory/claims-lead confirmation.
 *
 * Mechanical guards (enforced by scripts/validate-data.ts and tests):
 *  - `purpose` must be one of WELLNESS_PURPOSES verbatim;
 *  - no user-facing field may contain a disease, symptom or treatment term;
 *  - clinical taxonomy links remain separate; a separately labelled comfort collection is permitted
 *    clearly labelled comfort collections on condition pages without efficacy claims.
 */
import { z } from "zod";

export const WELLNESS_PURPOSES = [
  "For relaxation",
  "For creating a steadier sound environment",
  "For reducing distraction from changing environmental sounds",
  "For winding down",
  "For a calmer listening environment",
] as const;

export const WELLNESS_WORDING_APPROVAL = {
  approvedBy: "Product owner",
  date: "2026-09-29",
  scope: "General-wellness purpose phrases only; no disease, symptom or treatment wording.",
  pendingReview: "Regulatory / claims lead confirmation",
} as const;

/**
 * Terms that must never appear in wellness copy (case-insensitive).
 * A trailing "*" matches any word starting with the stem ("treat*" → treatment);
 * otherwise the whole word must match (plural "s" allowed), so "pain" does not flag "painted".
 */
export const WELLNESS_FORBIDDEN_TERMS = [
  "anxiety", "anxious", "insomnia", "sleep disorder", "adhd", "attention deficit", "tinnitus", "hyperacusis",
  "depress*", "dementia", "alzheimer*", "parkinson*", "stroke", "pain", "painful", "migraine", "autism", "ptsd",
  "disease", "disorder", "symptom", "condition", "patient", "diagnos*",
  "treat*", "cure", "cures", "curing", "heal*", "therap*", "remed*", "prevent*", "mitigat*", "relief", "reliev*", "reduce stress",
  "clinically", "proven", "prescri*", "dose", "dosage", "medical", "brainwave", "entrain*", "detox*",
  // Frequency-healing claims
  "solfeggio", "dna", "432 hz", "528 hz", "963 hz", "chakra*", "vibration*al healing", "miracle",
] as const;

const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PATTERNS = WELLNESS_FORBIDDEN_TERMS.map((term) => {
  const stem = term.endsWith("*");
  const body = escape(stem ? term.slice(0, -1) : term);
  return { term: stem ? term.slice(0, -1) : term, re: new RegExp(`(^|[^a-z])${body}${stem ? "" : "s?(?![a-z])"}`) };
});

export function forbiddenTermsIn(text: string): string[] {
  const t = text.toLowerCase();
  return PATTERNS.filter((p) => p.re.test(t)).map((p) => p.term);
}

const NoiseSource = z.object({ kind: z.literal("noise"), color: z.enum(["white", "pink", "brown"]), lowpassHz: z.number().min(1000).max(20000).optional() });
const ScapeSource = z.object({ kind: z.literal("soundscape"), preset: z.enum(["rain", "surf"]) });
const RecordingSource = z.object({
  kind: z.literal("recording"),
  src: z.string().regex(/^\/audio\/[a-z0-9/-]+\.m4a$/),
  /** Opus/WebM alternative for browsers without AAC. */
  srcOpus: z.string().regex(/^\/audio\/[a-z0-9/-]+\.webm$/),
  durationSec: z.number().positive(),
  crossfadeSec: z.number().min(2).max(20),
  /** Music playlist: ordered tracks (first track mirrors src/srcOpus/durationSec). */
  tracks: z
    .array(z.object({ src: z.string().regex(/^\/audio\/[a-z0-9/-]+\.m4a$/), srcOpus: z.string().regex(/^\/audio\/[a-z0-9/-]+\.webm$/), durationSec: z.number().positive() }))
    .optional(),
});

const BlendSource = z.object({ kind: z.literal("blend"), layers: z.array(z.object({ id: z.string().min(1), label: z.string().min(1), source: RecordingSource, gain: z.number().min(0).max(1), provenanceId: z.string().min(1) })).min(2).max(3) }).refine(s => new Set(s.layers.map(l => l.id)).size === s.layers.length && s.layers.reduce((n,l) => n+l.gain,0) <= 1, { message: "Layer IDs must be unique and default gains must sum to at most one" });

export const WellnessEnvironment = z
  .object({
    id: z.string().regex(/^wl-[a-z0-9-]+$/),
    name: z.string().min(1),
    purpose: z.enum(WELLNESS_PURPOSES),
    /** What the sound is and how it sounds. Descriptive only. */
    description: z.string().min(1),
    /** "synthesized" is shown to users so no one mistakes it for a field recording. */
    origin: z.enum(["procedural-noise", "synthesized-soundscape", "licensed-recording", "music-recording"]),
    source: z.discriminatedUnion("kind", [NoiseSource, ScapeSource, RecordingSource, BlendSource]),
    /** Attenuation-only loudness trim so every sound plays at the same integrated loudness (-24 LUFS). */
    levelTrimDb: z.number().max(0).min(-24),
    /** Provenance id for recorded sources (audio/registry/provenance.json). */
    provenanceId: z.string().optional(),
    delivery: z.enum(["speakers", "headphones", "either"]),
    durationsMin: z.array(z.number().int().positive()).min(1),
    defaultDurationMin: z.number().int().positive(),
    /** Permitted for ambient wellness use; never the default. */
    continuousAllowed: z.boolean(),
    fadeInSeconds: z.number().min(2).max(30),
    fadeOutSeconds: z.number().min(2).max(60),
    /** Brighter spectra are de-prioritized for people who report sound sensitivity. */
    bright: z.boolean(),
    /** Library grouping. */
    category: z.enum(["rain", "water", "ocean", "forest", "night", "wind", "fire", "places", "music", "tones", "noise"]),
    status: z.enum(["draft", "published"]),
    version: z.string(),
  })
  .refine((e) => e.durationsMin.includes(e.defaultDurationMin), { message: "defaultDurationMin must be one of durationsMin" });
export type WellnessEnvironment = z.infer<typeof WellnessEnvironment>;

export function wellnessCopyIssues(e: WellnessEnvironment): string[] {
  const issues: string[] = [];
  for (const [field, text] of [["name", e.name], ["purpose", e.purpose], ["description", e.description]] as const) {
    for (const term of forbiddenTermsIn(text)) issues.push(`${e.id}.${field} contains forbidden term "${term}"`);
  }
  return issues;
}
