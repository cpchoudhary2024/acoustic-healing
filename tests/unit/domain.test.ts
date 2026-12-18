import { describe, expect, it } from "vitest";
import { allowedChoices, isChoiceAllowed } from "@/domain/durationPolicy";
import { isPublishable, laneFor, publicationIssues, type Registry } from "@/domain/publication";
import type { ProtocolRecord } from "@/domain/schemas";
import { published, registry, taxonomy } from "@/domain/registry";

// Synthetic fixtures for rule testing only. Not clinical data; never loaded by the app.
const ev = { id: "EV-T", title: "t", design: "t", population: "t", intervention: "t", outcomes: [], evidenceTier: "moderate" as const, sources: [{ citation: "t", url: "https://example.org" }], lastReviewed: "2026-01-01", reviewStatus: "approved" as const };
const claim = { id: "CL-T", approvedWording: "t", claimType: "wellness" as const, evidenceIds: ["EV-T"], status: "approved" as const, lastReviewed: "2026-01-01" };
const proto: ProtocolRecord = { id: "P-T", name: "t", indication: "t", modality: "t", evidenceIds: ["EV-T"], claimIds: ["CL-T"], allowedDurationsMin: [20], delivery: "headphones", status: "approved", stopCriteria: ["t"] };
const reg = (over: Partial<Registry> = {}): Registry => ({ evidence: [ev], claims: [claim], protocols: [proto], ...over });

describe("publication rules", () => {
  it("publishes a fully approved chain", () => {
    expect(publicationIssues(proto, reg())).toEqual([]);
    expect(laneFor(proto, reg())).toBe("wellness");
  });
  it("blocks drafts, unapproved claims, unapproved evidence, and missing stop criteria", () => {
    expect(isPublishable({ ...proto, status: "draft" }, reg())).toBe(false);
    expect(isPublishable(proto, reg({ claims: [{ ...claim, status: "clinical-review" }] }))).toBe(false);
    expect(isPublishable(proto, reg({ evidence: [{ ...ev, reviewStatus: "reviewed" }] }))).toBe(false);
    expect(isPublishable({ ...proto, stopCriteria: [] }, reg())).toBe(false);
  });
  it("blocks approval labels when parameters, stop rules or reviews remain unresolved", () => {
    for (const parameters of [{carrierHz: "UNKNOWN"}, {level: "UNRESOLVED: calibration"}, {nested: [{duration: "TBD"}]}]) expect(isPublishable({...proto,parameters},reg())).toBe(false);
    expect(isPublishable({...proto,stopCriteria:["UNRESOLVED"]},reg())).toBe(false);
    expect(isPublishable({...proto,reviewFlags:["REQUIRES_CLINICAL_REVIEW"]},reg())).toBe(false);
    expect(isPublishable({...proto,reviewFlags:["RESEARCH_ONLY"]},reg())).toBe(false);
    expect(isPublishable({...proto,parameters:{carrierHz:200},reviewFlags:[]},reg())).toBe(true);
  });
  it("requires approval for every directly referenced protocol evidence record", () => {
    const additional = {...ev,id:"EV-OTHER",reviewStatus:"draft" as const};
    expect(isPublishable({...proto,evidenceIds:["EV-T","EV-OTHER"]},reg({evidence:[ev,additional]}))).toBe(false);
  });
  it("blocks disease-treatment claims pending regulatory sign-off", () => {
    expect(isPublishable(proto, reg({ claims: [{ ...claim, claimType: "disease-treatment" }] }))).toBe(false);
  });
  it("keeps experimental protocols in the experimental lane only", () => {
    const exp = { ...proto, status: "experimental" as const };
    expect(isPublishable(exp, reg())).toBe(false);
    expect(isPublishable(exp, reg({ claims: [{ ...claim, claimType: "experimental" }] }))).toBe(true);
    expect(laneFor(exp, reg())).toBe("experimental");
  });
});

describe("duration policy", () => {
  it("never offers continuous unless the protocol allows it", () => {
    expect(allowedChoices({ allowedDurationsMin: [20, 10, 20] })).toEqual([{ kind: "minutes", minutes: 10 }, { kind: "minutes", minutes: 20 }]);
    expect(isChoiceAllowed({ allowedDurationsMin: [20] }, { kind: "continuous" })).toBe(false);
    expect(isChoiceAllowed({ allowedDurationsMin: [20] }, { kind: "minutes", minutes: 480 })).toBe(false);
    expect(allowedChoices({ allowedDurationsMin: [30], continuousAllowed: true }).at(-1)).toEqual({ kind: "continuous" });
  });
});

describe("shipped registry", () => {
  it("draft protocol records exist but none can publish until humans approve them", () => {
    expect(registry.protocols.length).toBeGreaterThan(0);
    expect(published).toHaveLength(0);
    for (const p of registry.protocols) expect(publicationIssues(p, registry).length).toBeGreaterThan(0);
  });
  it("no evidence record or claim is approved by the agent", () => {
    for (const e of registry.evidence) expect(e.reviewStatus).not.toBe("approved");
    for (const c of registry.claims) expect(c.status).not.toBe("approved");
  });
  it("every draft evidence record cites a resolvable DOI", () => {
    for (const e of registry.evidence) for (const s of e.sources) expect(s.url).toMatch(/^https:\/\/doi\.org\/10\./);
  });
  it("taxonomy links no protocols yet", () => {
    for (const e of [...taxonomy.conditions, ...taxonomy.goals, ...taxonomy.modalities]) expect(e.protocolIds).toEqual([]);
  });
});

import { WELLNESS_PURPOSES, forbiddenTermsIn, wellnessCopyIssues } from "@/domain/wellness";
import { wellness } from "@/domain/registry";

describe("wellness wording guard", () => {
  it("catches disease and treatment language", () => {
    expect(forbiddenTermsIn("Helps with anxiety and insomnia")).toEqual(expect.arrayContaining(["anxiety", "insomnia"]));
    expect(forbiddenTermsIn("A healing treatment")).toEqual(expect.arrayContaining(["treat", "heal"]));
    expect(forbiddenTermsIn("Clinically proven tinnitus relief")).toEqual(expect.arrayContaining(["clinically", "proven", "tinnitus", "relief"]));
  });
  it("blocks frequency-healing claims", () => {
    expect(forbiddenTermsIn("528 Hz DNA repair")).toEqual(expect.arrayContaining(["528 hz", "dna"]));
    expect(forbiddenTermsIn("Solfeggio chakra tones")).toEqual(expect.arrayContaining(["solfeggio", "chakra"]));
  });
  it("does not flag harmless words that merely contain a term", () => {
    expect(forbiddenTermsIn("A painted sky; treetops; steady air")).toEqual([]);
  });
  it("every shipped environment uses an approved purpose and passes the guard", () => {
    expect(wellness.length).toBeGreaterThanOrEqual(6);
    for (const w of wellness) {
      expect(WELLNESS_PURPOSES).toContain(w.purpose);
      expect(wellnessCopyIssues(w)).toEqual([]);
    }
  });
  it("brighter spectra are ordered last for sound-sensitive users", async () => {
    const { orderForComfort } = await import("@/domain/session");
    expect(orderForComfort([{ bright: true, id: 1 }, { bright: false, id: 2 }], true).map((x) => x.id)).toEqual([2, 1]);
    expect(orderForComfort([{ bright: true, id: 1 }, { bright: false, id: 2 }], null).map((x) => x.id)).toEqual([1, 2]);
  });
});
