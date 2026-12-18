import { describe, expect, it } from "vitest";
import { NIGHT_MODE } from "@/audio/engine";

describe("music night mode", () => {
  it("compresses gently enough to stay musical and fast enough to catch a sudden chord", () => {
    expect(NIGHT_MODE.ratio).toBeGreaterThanOrEqual(3);
    expect(NIGHT_MODE.ratio).toBeLessThanOrEqual(8);
    expect(NIGHT_MODE.attack).toBeLessThanOrEqual(0.03);
    expect(NIGHT_MODE.release).toBeGreaterThanOrEqual(0.5);
    expect(NIGHT_MODE.threshold).toBeLessThan(-24);
  });
});
