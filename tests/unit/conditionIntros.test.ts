import { describe, expect, it } from "vitest";
import { conditionIntros } from "@/domain/conditionIntros";
import { taxonomy } from "@/domain/registry";

describe("condition intros", () => {
  it("describe every condition in one or two short sentences without claims", () => {
    for (const c of taxonomy.conditions) {
      const intro = conditionIntros[c.slug];
      expect(intro, c.slug).toBeTruthy();
      expect(intro!.split(/(?<=\.)\s+/).length, c.slug).toBeLessThanOrEqual(2);
      expect(intro!.length, c.slug).toBeLessThan(240);
      expect(intro, c.slug).not.toMatch(/\b(cures?|heals?|treats?|proven)\b/i);
    }
  });
});
