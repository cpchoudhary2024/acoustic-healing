import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import deliveryChecks from "../../audio/registry/originals-qa.json";
import { ORIGINAL_SCORE_IDS, supportiveCollections } from "@/domain/supportiveListening";
import { fromWellness } from "@/domain/session";
import { findWellness, provenance, published, taxonomy } from "@/domain/registry";

type OriginalProvenance = (typeof provenance)[number] & {
  licenseStatus: string;
  masterFile: string;
  masterSha256: string;
  technicalQa: string;
};

const scores = ORIGINAL_SCORE_IDS.map((id) => {
  const w = findWellness(id);
  if (w?.source.kind !== "recording") throw new Error(`${id} is not a published recording`);
  return { w, source: w.source, p: provenance.find((p) => p.assetId === w.provenanceId) as OriginalProvenance };
});

describe("original supportive listening", () => {
  it("ships eight original scores with delivery files and passed QA", () => {
    expect(scores).toHaveLength(8);
    for (const { w, source, p } of scores) {
      expect(w.continuousAllowed).toBe(false);
      expect(existsSync(`public${source.src}`)).toBe(true);
      expect(existsSync(`public${source.srcOpus}`)).toBe(true);
      expect(fromWellness(w, provenance).originLabel).toBe("Original synthesized composition");
      expect(p.licenseStatus).toBe("original");
      expect(p.technicalQa).toBe("passed");
      expect(p.masterSha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  // Masters are large and kept out of the repository; verify them wherever they are present.
  it.skipIf(!existsSync("audio/masters"))("matches each recorded master checksum", () => {
    for (const { p } of scores) {
      expect(createHash("sha256").update(readFileSync(p.masterFile)).digest("hex")).toBe(p.masterSha256);
    }
  });

  it("gives every condition several choices without approving treatment claims", () => {
    for (const c of taxonomy.conditions) {
      const ids = supportiveCollections[c.slug]?.ids ?? [];
      expect(ids.length).toBeGreaterThanOrEqual(3);
      for (const id of ids) expect(ORIGINAL_SCORE_IDS).toContain(id);
    }
    expect(published).toHaveLength(0);
  });

  it("suggests published, non-tone library sounds for every condition", () => {
    for (const c of taxonomy.conditions) {
      const collection = supportiveCollections[c.slug]!;
      expect(collection.sounds.length, c.slug).toBeGreaterThanOrEqual(2);
      expect(collection.soundsNote.length, c.slug).toBeGreaterThan(20);
      for (const id of collection.sounds) {
        const w = findWellness(id);
        expect(w, id).toBeDefined();
        expect(w!.category, id).not.toBe("tones");
      }
    }
    for (const id of supportiveCollections["sound-sensitivity"]!.sounds) expect(findWellness(id)!.bright, id).toBe(false);
  });

  it("passes every independently decoded delivery check", () => {
    expect(deliveryChecks).toHaveLength(16);
    for (const check of deliveryChecks as { passed: boolean }[]) expect(check.passed).toBe(true);
  });
});
