import { describe, expect, it } from "vitest";
import { equalPowerCurve, equalPowerGains, planLayer, validateLayers } from "@/audio/dsp/layers";
import { Xoshiro128 } from "@/audio/dsp/noise";

describe("equal-power crossfade", () => {
  it("keeps constant power throughout", () => {
    for (let t = 0; t <= 1; t += 0.05) {
      const g = equalPowerGains(t);
      expect(g.out ** 2 + g.in ** 2).toBeCloseTo(1, 10);
    }
  });
  it("curves start and end exactly at 0 and 1", () => {
    const c = equalPowerCurve(64, "in");
    expect(c[0]).toBeCloseTo(0, 6);
    expect(c[63]).toBeCloseTo(1, 6);
  });
});

describe("layer planning", () => {
  it("flags layers that realign too quickly or have oversized crossfades", () => {
    expect(validateLayers([{ id: "a", lengthSec: 60, crossfadeSec: 4 }, { id: "b", lengthSec: 120, crossfadeSec: 4 }])).toContain("layers realign every 120 s (< 14400 s)");
    expect(validateLayers([{ id: "a", lengthSec: 10, crossfadeSec: 5 }])).toEqual(["a: crossfade must be in (0, length/4]"]);
  });
  it("accepts co-prime-ish long layers", () => {
    expect(validateLayers([{ id: "bed", lengthSec: 613.7, crossfadeSec: 8 }, { id: "birds", lengthSec: 421.3, crossfadeSec: 3 }])).toEqual([]);
  });
  it("covers the window continuously with overlapping passes", () => {
    const p = new Xoshiro128(1);
    const plan = planLayer({ id: "bed", lengthSec: 300, crossfadeSec: 6 }, 3600, () => (p.nextBipolar() + 1) / 2);
    for (let i = 1; i < plan.length; i++) {
      const prev = plan[i - 1]!;
      const prevEnd = prev.startSec + (300 - prev.offsetSec);
      expect(plan[i]!.startSec).toBeCloseTo(prevEnd - 6, 6); // overlap exactly one crossfade
    }
    expect(new Set(plan.map((x) => x.offsetSec.toFixed(3))).size).toBe(plan.length); // no identical restarts
  });
});
