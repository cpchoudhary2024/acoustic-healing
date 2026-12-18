import { describe, expect, it } from "vitest";
import { normalizedLayerGains } from "@/audio/engine";
import { wellness, provenance } from "@/domain/registry";
import { fromWellness } from "@/domain/session";
describe("recorded environment blends", () => {
  it("attenuates even fully correlated layers without amplifying quiet mixes", () => {
    expect(normalizedLayerGains([.65,.25])).toEqual([.65,.25]);
    expect(normalizedLayerGains([1,1])).toEqual([.5,.5]);
    expect(normalizedLayerGains([-1,NaN,Infinity])).toEqual([0,0,0]);
    for (const weights of [[1,1,1],[.8,.6,.3],[0,0]]) expect(normalizedLayerGains(weights).reduce((a,b)=>a+b,0)).toBeLessThanOrEqual(1);
  });
  it("preserves attribution for every recording layer", () => {
    const blends=wellness.filter(w => w.source.kind === "blend");
    expect(blends).toHaveLength(6);
    for (const w of blends) {
      if(w.source.kind !== "blend") continue;
      const session=fromWellness(w,provenance);
      expect(session.credits).toHaveLength(w.source.layers.length);
      for(const layer of w.source.layers) expect(provenance.some(p=>p.assetId===layer.provenanceId)).toBe(true);
    }
  });
});
