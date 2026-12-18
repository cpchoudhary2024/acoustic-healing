/**
 * Registry validation (CI gate). Checks:
 *  1. every record against its JSON Schema (the contract in /schemas);
 *  2. every record against the runtime Zod schema;
 *  3. unique IDs and resolvable cross-references;
 *  4. taxonomy only references protocols that are publishable;
 *  5. prohibited wording never appears in approved claim text.
 */
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { ClaimRecord, EngineeringSignal, EvidenceRecord, ProtocolRecord, Taxonomy, AudioAsset } from "../src/domain/schemas";
import { publicationIssues } from "../src/domain/publication";
import { WellnessEnvironment, wellnessCopyIssues } from "../src/domain/wellness";
import { forbiddenTermsIn } from "../src/domain/wellness";

const root = resolve(import.meta.dirname, "..");
const read = (p: string): unknown => JSON.parse(readFileSync(resolve(root, p), "utf8"));
const errors: string[] = [];

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

function checkJsonSchema(schemaFile: string, dataFile: string) {
  const validate = ajv.compile(read(`schemas/${schemaFile}`) as object);
  const items = read(dataFile);
  if (!Array.isArray(items)) return errors.push(`${dataFile}: expected an array`);
  items.forEach((item, i) => {
    if (!validate(item)) errors.push(`${dataFile}[${i}]: ${ajv.errorsText(validate.errors)}`);
  });
}

checkJsonSchema("evidence-record.schema.json", "data/evidence/index.json");
checkJsonSchema("claim-record.schema.json", "data/claims/index.json");
checkJsonSchema("protocol-record.schema.json", "data/protocols/index.json");
checkJsonSchema("audio-asset.schema.json", "audio/registry/index.json");
checkJsonSchema("acoustic-spec.schema.json", "data/acoustic/specs.json");

function zodParse<T>(schema: z.ZodType<T>, file: string): T | undefined {
  const r = schema.safeParse(read(file));
  if (!r.success) {
    errors.push(`${file}: ${z.prettifyError(r.error)}`);
    return undefined;
  }
  return r.data;
}

const evidence = zodParse(z.array(EvidenceRecord), "data/evidence/index.json") ?? [];
const claims = zodParse(z.array(ClaimRecord), "data/claims/index.json") ?? [];
const protocols = zodParse(z.array(ProtocolRecord), "data/protocols/index.json") ?? [];
const assets = zodParse(z.array(AudioAsset), "audio/registry/index.json") ?? [];
const taxonomy = zodParse(Taxonomy, "data/taxonomy/taxonomy.json");
const signals = zodParse(z.array(EngineeringSignal), "data/engineering/signals.json") ?? [];
const wellness = zodParse(z.array(WellnessEnvironment), "data/wellness/environments.json") ?? [];
unique("wellness", wellness.map((w) => w.id));
for (const w of wellness) errors.push(...wellnessCopyIssues(w));

function unique(kind: string, ids: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) errors.push(`duplicate ${kind} id: ${id}`);
    seen.add(id);
  }
}
unique("evidence", evidence.map((e) => e.id));
unique("claim", claims.map((c) => c.id));
unique("protocol", protocols.map((p) => p.id));
unique("asset", assets.map((a) => a.id));
unique("signal", signals.map((s) => s.id));

for (const c of claims) {
  for (const id of c.evidenceIds) if (!evidence.some((e) => e.id === id)) errors.push(`claim ${c.id}: unresolved evidence ${id}`);
  if (c.status === "approved") {
    if (!c.lastReviewed) errors.push(`claim ${c.id}: approved without lastReviewed`);
    if (c.evidenceIds.length === 0) errors.push(`claim ${c.id}: approved without evidence`);
    for (const w of c.prohibitedWording ?? []) {
      if (c.approvedWording.toLowerCase().includes(w.toLowerCase())) errors.push(`claim ${c.id}: approved wording contains prohibited phrase "${w}"`);
    }
  }
}
// Records the agent drafted carry review flags; they can never be marked approved without clearing them.
for (const raw of read("data/evidence/index.json") as { id: string; reviewStatus?: string; reviewFlags?: string[] }[]) {
  if (raw.reviewFlags?.includes("DRAFT") && raw.reviewStatus === "approved") errors.push(`evidence ${raw.id}: approved while still flagged DRAFT`);
}
for (const raw of read("data/claims/index.json") as { id: string; status: string; reviewFlags?: string[] }[]) {
  if (raw.reviewFlags?.includes("DRAFT") && raw.status === "approved") errors.push(`claim ${raw.id}: approved while still flagged DRAFT`);
}
// Every playable sound must have an acoustic spec, and specs must not
// carry a single "therapeutic frequency" for noise.
const specs = read("data/acoustic/specs.json") as { subjectId: string; modality: string; parameters?: Record<string, unknown> }[];
for (const id of [...wellness.map((w) => w.id), ...signals.map((s) => s.id)]) {
  if (!specs.some((s) => s.subjectId === id)) errors.push(`acoustic spec missing for ${id}`);
}
for (const s of specs) {
  const known = [...wellness.map((w) => w.id), ...signals.map((x) => x.id), ...protocols.map((p) => p.id)];
  if (!known.includes(s.subjectId)) errors.push(`acoustic spec for unknown subject ${s.subjectId}`);
}
// Recorded sources: file must exist and carry full provenance with an acceptable licence.
const prov = read("audio/registry/provenance.json") as { assetId: string; licenseStatus: string; processedSha256?: string; deliveryFile?: string }[];
for (const w of wellness) {
  if (w.source.kind !== "recording" && w.source.kind !== "blend") continue;
  const items = w.source.kind === "blend" ? w.source.layers.flatMap(l => l.source.tracks?.length ? l.source.tracks : [l.source]) : w.source.tracks?.length ? w.source.tracks : [w.source];
  for (const it of items) {
    for (const f of [it.src, it.srcOpus]) {
      try {
        readFileSync(resolve(root, "public" + f));
      } catch {
        errors.push(`${w.id}: recording file missing ${f}`);
      }
    }
    // Each file must trace to a provenance record with an allowed licence.
    const pv = prov.find((p) => p.deliveryFile === "public" + it.src) ?? (w.source.kind === "blend" || w.source.tracks ? undefined : prov.find((p) => p.assetId === w.provenanceId));
    if (!pv) errors.push(`${w.id}: no provenance record for ${it.src}`);
    else if (!["public-domain", "cc0", "cc-by", "original"].includes(pv.licenseStatus)) errors.push(`${w.id}: ${it.src} licence ${pv.licenseStatus} not allowed`);
  }
}
for (const a of assets) if (!protocols.some((p) => p.id === a.protocolId)) errors.push(`asset ${a.id}: unresolved protocol ${a.protocolId}`);

if (taxonomy) {
  for (const c of taxonomy.conditions) {
    if (c.wellnessIds.length) errors.push(`taxonomy condition ${c.slug}: wellness environments may not be linked from condition pages`);
  }
  for (const entry of [...taxonomy.goals, ...taxonomy.modalities]) {
    for (const id of entry.wellnessIds) {
      const w = wellness.find((x) => x.id === id);
      if (!w) errors.push(`taxonomy ${entry.slug}: unresolved wellness ${id}`);
      else if (w.status !== "published") errors.push(`taxonomy ${entry.slug}: links unpublished wellness ${id}`);
    }
  }
  // Goal/modality summaries sit next to wellness sessions, so they get the same wording guard.
  for (const entry of [...taxonomy.goals, ...taxonomy.modalities]) {
    if (entry.wellnessIds.length) for (const term of forbiddenTermsIn(entry.summary)) errors.push(`taxonomy ${entry.slug}: summary contains "${term}" next to wellness content`);
  }
  for (const entry of [...taxonomy.conditions, ...taxonomy.goals, ...taxonomy.modalities]) {
    for (const pid of entry.protocolIds) {
      const p = protocols.find((x) => x.id === pid);
      if (!p) errors.push(`taxonomy ${entry.slug}: unresolved protocol ${pid}`);
      else {
        const issues = publicationIssues(p, { evidence, claims, protocols });
        if (issues.length) errors.push(`taxonomy ${entry.slug} links unpublishable protocol ${pid}: ${issues.map((i) => i.message).join("; ")}`);
      }
    }
  }
}

if (errors.length) {
  console.error(`Registry validation failed (${errors.length}):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(
  `Registry OK: ${evidence.length} evidence, ${claims.length} claims, ${protocols.length} protocols, ${assets.length} assets, ${signals.length} engineering signals, ${wellness.length} wellness environments.`,
);
