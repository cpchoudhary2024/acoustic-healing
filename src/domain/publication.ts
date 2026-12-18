/**
 * Publication rules: which registry records may reach a public page.
 * Pure functions so they can be unit-tested and reused by the validator.
 */
import type { ClaimRecord, EvidenceRecord, ProtocolRecord, EvidenceTier } from "./schemas";

export type Lane = "clinical-support" | "experimental" | "wellness";

export interface Registry {
  evidence: EvidenceRecord[];
  claims: ClaimRecord[];
  protocols: ProtocolRecord[];
}

export interface PublicationIssue {
  recordId: string;
  message: string;
}

/**
 * A protocol is publishable only if it is approved (or explicitly experimental)
 * AND every claim it references is approved AND every evidence record those
 * claims cite is approved. Anything else stays unpublished.
 */
export function publicationIssues(protocol: ProtocolRecord, reg: Registry): PublicationIssue[] {
  const issues: PublicationIssue[] = [];
  const add = (message: string) => issues.push({ recordId: protocol.id, message });

  if (protocol.status !== "approved" && protocol.status !== "experimental") {
    add(`status is "${protocol.status}"`);
  }
  // Approval labels cannot make unresolved dosing or incomplete reviews executable.
  const unresolved = (value: unknown): boolean => typeof value === "string" ? /\b(UNRESOLVED|UNKNOWN|TBD)\b/i.test(value) : Array.isArray(value) ? value.some(unresolved) : !!value && typeof value === "object" ? Object.values(value).some(unresolved) : false;
  if (unresolved(protocol.parameters)) add("acoustic parameters are unresolved");
  if (unresolved(protocol.stopCriteria)) add("stop criteria are unresolved");
  if (protocol.reviewFlags?.some(flag => /^(DRAFT|RESEARCH_ONLY|REQUIRES_|DO_NOT_PUBLISH)/.test(flag))) add("required protocol reviews remain incomplete");
  if (protocol.claimIds.length === 0) add("no claim records");
  if (protocol.evidenceIds.length === 0) add("no evidence records");
  if (protocol.allowedDurationsMin.length === 0 && !protocol.continuousAllowed) add("no allowed durations");
  if (!protocol.stopCriteria?.length) add("no stop criteria");

  for (const claimId of protocol.claimIds) {
    const claim = reg.claims.find((c) => c.id === claimId);
    if (!claim) {
      add(`unresolved claim ${claimId}`);
      continue;
    }
    if (claim.status !== "approved") add(`claim ${claimId} is "${claim.status}"`);
    if (claim.claimType === "disease-treatment") add(`claim ${claimId} is a disease-treatment claim (requires separate regulatory sign-off)`);
    if (protocol.status === "experimental" && claim.claimType !== "experimental") {
      add(`experimental protocol references non-experimental claim ${claimId}`);
    }
    for (const evId of claim.evidenceIds) {
      const ev = reg.evidence.find((e) => e.id === evId);
      if (!ev) add(`claim ${claimId} cites unresolved evidence ${evId}`);
      else if (ev.reviewStatus !== "approved") add(`evidence ${evId} is not approved`);
    }
  }
  for (const evId of protocol.evidenceIds) {
    const ev = reg.evidence.find(e => e.id === evId);
    if (!ev) add(`unresolved evidence ${evId}`);
    else if (ev.reviewStatus !== "approved") add(`protocol evidence ${evId} is not approved`);
  }
  return issues;
}

export function isPublishable(protocol: ProtocolRecord, reg: Registry): boolean {
  return publicationIssues(protocol, reg).length === 0;
}

export function publishedProtocols(reg: Registry): ProtocolRecord[] {
  return reg.protocols.filter((p) => isPublishable(p, reg));
}

export function laneFor(protocol: ProtocolRecord, reg: Registry): Lane {
  if (protocol.status === "experimental") return "experimental";
  const types = protocol.claimIds.map((id) => reg.claims.find((c) => c.id === id)?.claimType);
  if (types.some((t) => t === "experimental")) return "experimental";
  if (types.every((t) => t === "wellness")) return "wellness";
  return "clinical-support";
}

/** Evidence badge labels. Always words, never a numeric score. */
export const tierBadge: Record<EvidenceTier, { label: string; meaning: string }> = {
  strong: { label: "Strong evidence", meaning: "Consistent findings from high-quality reviews or guidelines for this exact use." },
  moderate: { label: "Moderate evidence", meaning: "Research suggests a benefit, with some uncertainty or narrower populations." },
  emerging: { label: "Emerging evidence", meaning: "Early or inconsistent research. Benefit is not established." },
  mechanistic: { label: "Experimental", meaning: "Based on a proposed mechanism, not on shown benefit in people." },
  unsupported: { label: "Insufficient evidence", meaning: "Current evidence is not enough to recommend this use." },
  "evidence-against": { label: "Evidence does not support this use", meaning: "Studies suggest this does not help, or may cause harm." },
};
