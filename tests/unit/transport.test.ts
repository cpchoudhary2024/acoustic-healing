import { describe, expect, it } from "vitest";
import { clampSeek, previousTarget } from "@/audio/recorded";
import { formatTime } from "@/components/Transport";

describe("clampSeek", () => {
  it("keeps seeks inside the track and out of the closing crossfade", () => {
    expect(clampSeek(-10, 300, 4)).toBe(0);
    expect(clampSeek(120, 300, 4)).toBe(120);
    expect(clampSeek(299, 300, 4)).toBe(294);
  });
});

describe("previousTarget", () => {
  it("restarts the current track after the first 3 seconds", () => {
    expect(previousTarget(4, 42, 10)).toEqual({ track: 4, timeSec: 0 });
  });
  it("goes to the previous track near the start, wrapping at the first", () => {
    expect(previousTarget(4, 1, 10)).toEqual({ track: 3, timeSec: 0 });
    expect(previousTarget(0, 1, 10)).toEqual({ track: 9, timeSec: 0 });
  });
});

describe("formatTime", () => {
  it("formats like a media player", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(75.9)).toBe("1:15");
    expect(formatTime(3725)).toBe("1:02:05");
  });
});
