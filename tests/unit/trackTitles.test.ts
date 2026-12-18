import { describe, expect, it } from "vitest";
import wellness from "../../data/wellness/environments.json";
import { trackTitle } from "@/domain/trackTitles";

describe("trackTitle", () => {
  it("names a known track", () => {
    expect(trackTitle("/audio/music2/debussy-clair-de-lune-v1.m4a")).toBe("Clair de lune · Debussy");
  });
  it("has a curated title for every playlist track in the registry", () => {
    const envs = (Array.isArray(wellness) ? wellness : (wellness as { environments: unknown[] }).environments) as { source?: { tracks?: { src: string }[] }; tracks?: { src: string }[] }[];
    const srcs = envs.flatMap((e) => (e.source?.tracks ?? e.tracks ?? []).map((t) => t.src));
    expect(srcs.length).toBeGreaterThan(30);
    for (const s of srcs) expect(trackTitle(s), s).toContain(" · ");
  });
});
