import { expect, test } from "@playwright/test";

/**
 * Renders the shipped worklet bundle in a real browser (OfflineAudioContext) with the
 * engine's fade envelope, and checks the output: starts at silence, no clicks, no
 * clipping, independent channels, stays under the nominal level.
 */
test("shipped noise worklet renders click-free faded output in the browser", async ({ page }) => {
  await page.goto("/lab");
  const result = await page.evaluate(async () => {
    const out: Record<string, { first: number; peak: number; maxStepFade: number; corr: number; nonFinite: number; rms: number }> = {};
    for (const color of ["white", "pink", "brown"]) {
      const sr = 48000;
      const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: sr * 6, sampleRate: sr });
      await ctx.audioWorklet.addModule("/worklets/noise-processor.js");
      const node = new AudioWorkletNode(ctx, "noise-processor", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { source: { kind: "noise", color }, seed: 42 } });
      const env = new GainNode(ctx, { gain: 0 });
      env.gain.setValueAtTime(0, 0);
      env.gain.linearRampToValueAtTime(1, 2);
      env.gain.setValueAtTime(1, 4);
      env.gain.linearRampToValueAtTime(0, 6);
      node.connect(env).connect(ctx.destination);
      const buf = await ctx.startRendering();
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let peak = 0, maxStepFade = 0, num = 0, dl = 0, dr = 0, nonFinite = 0, sumSq = 0, n = 0;
      for (let i = 0; i < l.length; i++) {
        const a = l[i]!, b = r[i]!;
        if (!Number.isFinite(a) || !Number.isFinite(b)) nonFinite++;
        peak = Math.max(peak, Math.abs(a), Math.abs(b));
        num += a * b; dl += a * a; dr += b * b;
        if (i >= 2 * sr && i < 4 * sr) { sumSq += a * a; n++; }
        // During the first 50 ms of fade-in the envelope is < 2.5%, so any step here is a click.
        if (i > 0 && i < sr * 0.05) maxStepFade = Math.max(maxStepFade, Math.abs(a - l[i - 1]!));
      }
      out[color] = { first: Math.abs(l[0]!), peak, maxStepFade, corr: num / Math.sqrt(dl * dr), nonFinite, rms: Math.sqrt(sumSq / n) };
    }
    return out;
  });
  for (const [color, r] of Object.entries(result)) {
    expect(r.first, color).toBeLessThan(1e-6);
    expect(r.nonFinite, color).toBe(0);
    expect(r.peak, color).toBeLessThan(0.5);
    expect(r.maxStepFade, color).toBeLessThan(0.01);
    // Brown noise decorrelates slowly (~8 ms), so 6 s gives only ~750 independent samples:
    // chance correlation has σ ≈ 0.037. Bounds are ~4σ for each color.
    expect(Math.abs(r.corr), color).toBeLessThan(color === "brown" ? 0.15 : 0.05);
    const rmsDb = 20 * Math.log10(r.rms);
    expect(rmsDb, color).toBeGreaterThan(-22);
    expect(rmsDb, color).toBeLessThan(-18);
  }
});
