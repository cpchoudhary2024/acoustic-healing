import { describe, expect, it } from "vitest";
import { PACES, breathPhase, cycleLength } from "@/components/BreathingCue";

describe("breathing cue phase", () => {
  const even = PACES[0]!, longer = PACES[1]!;
  it("switches at the in/out boundary", () => {
    expect(breathPhase(0, even).phase).toBe("in");
    expect(breathPhase(3.99, even).phase).toBe("in");
    expect(breathPhase(4, even).phase).toBe("out");
    expect(breathPhase(8, even)).toEqual({ phase: "in", progress: 0 });
  });
  it("supports a longer out-breath", () => {
    expect(breathPhase(9.9, longer).phase).toBe("out");
    expect(breathPhase(10, longer).phase).toBe("in");
    expect(breathPhase(7, longer).progress).toBeCloseTo(0.5);
  });
  it("is stable for negative offsets", () => {
    expect(breathPhase(-1, even).phase).toBe("out");
  });
  it("walks through holds in box breathing", () => {
    const box = PACES.find((p) => p.id === "box")!;
    expect(cycleLength(box)).toBe(16);
    expect(breathPhase(2, box).phase).toBe("in");
    expect(breathPhase(5, box).phase).toBe("hold");
    expect(breathPhase(9, box).phase).toBe("out");
    expect(breathPhase(13, box)).toEqual({ phase: "rest", progress: 0.25 });
    expect(breathPhase(16, box).phase).toBe("in");
  });
  it("never produces a hold for paces without one", () => {
    for (let t = 0; t < 40; t += 0.25) expect(["in", "out"]).toContain(breathPhase(t, PACES[2]!).phase);
  });
});
