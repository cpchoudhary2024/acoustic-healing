import { describe, expect, it } from "vitest";
import { SoundscapeGenerator } from "@/audio/dsp/soundscape";
import { clampMix } from "@/audio/environment";
import { qualityDefaults, sceneFor } from "@/visuals/scenes";

describe("shared physical environment state", () => {
  it.each(["rain", "surf"] as const)("%s mixer quiets actual sound and state without invalid samples", preset => {
    const source = new SoundscapeGenerator(preset, 48000, 42);
    const left = new Float32Array(48000), right = new Float32Array(48000);
    source.fill(left, right);
    const energy = (data: Float32Array) => data.reduce((sum,v) => sum+v*v,0);
    const before=energy(left);
    source.setMix({ bed: 0, detail: 0 });
    source.fill(left,right); source.fill(left,right);
    expect(energy(left)).toBeLessThan(before*0.0001);
    expect([...left,...right].every(Number.isFinite)).toBe(true);
    expect(preset === "rain" ? source.environment.rainIntensity : source.environment.waveIntensity).toBeLessThan(0.001);
    expect(source.clipCount).toBe(0);
  });
  it("surf event progresses through approach and recession in sample time", () => {
    const source = new SoundscapeGenerator("surf", 48000, 88);
    const block = new Float32Array(4800), right = new Float32Array(4800);
    const phases: number[]=[];
    for(let i=0;i<150;i++){ source.fill(block,right); phases.push(source.environment.wavePhase); }
    expect(phases.some(x => x>0 && x<0.5)).toBe(true);
    expect(phases.some(x => x>0.5 && x<=1)).toBe(true);
    expect(phases.every(x => x>=0 && x<=1)).toBe(true);
  });
  it("rejects invalid mixer values and respects constrained devices", () => {
    expect(clampMix(NaN)).toBe(0); expect(clampMix(20)).toBe(1); expect(clampMix(-1)).toBe(0);
    expect(qualityDefaults("auto",true).fps).toBe(15);
    expect(qualityDefaults("reduced",false).still).toBe(true);
    expect(sceneFor("noise")).toBeNull();
  });
});
