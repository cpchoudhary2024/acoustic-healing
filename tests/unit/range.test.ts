import { describe, expect, it } from "vitest";
import { parseRange } from "../../cloudflare/range";

describe("byte ranges for media", () => {
  it("handles the probes Safari sends", () => {
    expect(parseRange("bytes=0-1", 1000)).toEqual([0, 1]);
    expect(parseRange("bytes=0-", 1000)).toEqual([0, 999]);
    expect(parseRange("bytes=500-2000", 1000)).toEqual([500, 999]);
    expect(parseRange("bytes=-100", 1000)).toEqual([900, 999]);
  });
  it("rejects ranges it cannot satisfy", () => {
    expect(parseRange("bytes=1000-", 1000)).toBeNull();
    expect(parseRange("bytes=5-2", 1000)).toBeNull();
    expect(parseRange("items=0-1", 1000)).toBeNull();
    expect(parseRange("bytes=-", 1000)).toBeNull();
  });
});
