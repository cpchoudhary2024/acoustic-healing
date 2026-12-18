import { describe, expect, it } from "vitest";
import { playbackFor } from "@/audio/mediaSession";

describe("playbackFor", () => {
  it("maps player states to OS playback states", () => {
    expect(playbackFor("playing")).toBe("playing");
    expect(playbackFor("resuming")).toBe("playing");
    expect(playbackFor("paused")).toBe("paused");
    expect(playbackFor("interrupted")).toBe("paused");
    expect(playbackFor("idle")).toBe("none");
    expect(playbackFor("ended")).toBe("none");
  });
});
