import { describe, expect, it } from "vitest";
import { researchCountFor, researchNote } from "@/domain/conditionResearch";

const recs = [
  { condition: "tinnitus", goal: null, title: "Sound therapy for chronic tinnitus", population: "adults" },
  { condition: "Parkinson's disease gait", goal: null, title: "Rhythmic cueing", population: null },
  { condition: null, goal: "sleep", title: "Broadband noise as a sleep aid", population: null },
];

describe("researchCountFor", () => {
  it("matches records to condition pages", () => {
    expect(researchCountFor("tinnitus", recs)).toBe(1);
    expect(researchCountFor("parkinson-gait", recs)).toBe(1);
    expect(researchCountFor("sleep-difficulty", recs)).toBe(1);
    expect(researchCountFor("pain", recs)).toBe(0);
    expect(researchCountFor("unknown-slug", recs)).toBe(0);
  });
  it("words the count without implying a result", () => {
    expect(researchNote(0)).toBe("No studies collected yet");
    expect(researchNote(1)).toBe("1 study under review");
    expect(researchNote(8)).toBe("8 studies under review");
  });
});
