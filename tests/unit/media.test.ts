import { describe, expect, it } from "vitest";
import { mediaTimeline, mediaBySession } from "@/visuals/media";
import { recordedWaveAt } from "@/audio/natureTimeline";
import { defaultPreferences } from "@/accessibility/preferences";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
describe("real nature media", () => {
  it("has local posters and both playback tiers for every mapped environment", () => {
    for(const media of Object.values(mediaBySession)) for(const path of [media.poster,media.video,media.lowVideo]) expect(existsSync(resolve("public",path.slice(1))),path).toBe(true);
  });
  it("crossfades at loop boundaries with a shared clock", () => {
    expect(mediaTimeline(0,12)).toMatchObject({active:0,blend:1});
    expect(mediaTimeline(10.5,12)).toMatchObject({active:1,blend:0});
    expect(mediaTimeline(11.25,12)).toMatchObject({active:1,blend:.5});
    expect(mediaTimeline(21,12)).toMatchObject({active:0,blend:0});
    expect(mediaTimeline(-5,12).positions[0]).toBe(0);
  });
  it("maps recorded wave approach, crest and recession to physical phases", () => {
    const events=[{start:10,peak:14,end:20,intensity:.8}];
    expect(recordedWaveAt(10,events).wavePhase).toBe(0);
    expect(recordedWaveAt(14,events).wavePhase).toBe(.5);
    expect(recordedWaveAt(20,events).wavePhase).toBe(1);
    expect(recordedWaveAt(17,events).waveIntensity).toBe(.8);
  });
  it("starts in dark mode", () => { expect(defaultPreferences.theme).toBe("dark"); });
});
