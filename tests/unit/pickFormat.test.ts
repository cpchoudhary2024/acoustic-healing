// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { pickFormat } from "@/audio/recorded";

const spec = { src: "/audio/a.m4a", srcOpus: "/audio/a.webm" };
afterEach(() => vi.restoreAllMocks());

function stub(answers: Record<string, CanPlayTypeResult>) {
  vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockImplementation((t) => answers[t] ?? "");
}

describe("pickFormat", () => {
  it("prefers Opus when the browser is confident", () => {
    stub({ 'audio/webm; codecs="opus"': "probably", 'audio/mp4; codecs="mp4a.40.2"': "probably" });
    expect(pickFormat(spec)).toBe(spec.srcOpus);
  });
  it("falls back to AAC when Opus is only 'maybe' or unsupported", () => {
    stub({ 'audio/webm; codecs="opus"': "maybe" });
    expect(pickFormat(spec)).toBe(spec.src);
    vi.restoreAllMocks();
    stub({});
    expect(pickFormat(spec)).toBe(spec.src);
  });
});
