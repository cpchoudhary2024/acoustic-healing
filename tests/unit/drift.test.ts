import { describe, expect, it } from "vitest";
import { DRIFT_FLOOR_DB, driftCurve } from "@/audio/drift";

const db = (g: number) => 20 * Math.log10(g);

describe("driftCurve", () => {
  it("falls from unity to the floor in equal decibel steps", () => {
    const c = driftCurve(5, 1);
    expect(c[0]).toBeCloseTo(1, 6);
    expect(db(c[4]!)).toBeCloseTo(DRIFT_FLOOR_DB, 6);
    const steps = [1, 2, 3, 4].map((i) => db(c[i]!) - db(c[i - 1]!));
    for (const s of steps) expect(s).toBeCloseTo(DRIFT_FLOOR_DB / 4, 6);
  });
  it("never raises the level when already below the floor", () => {
    const c = driftCurve(3, 0.2);
    expect(c[2]).toBeCloseTo(0.2, 6);
  });
});
