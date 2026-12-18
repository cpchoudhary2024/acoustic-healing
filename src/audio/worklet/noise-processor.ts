/**
 * AudioWorklet processor for procedural sources. Bundled by scripts/build-worklet.mjs
 * into public/worklets/noise-processor.js. Uses the same generators the unit tests
 * verify. Noise channels use independent seeds (decorrelated stereo).
 */
import { NoiseGenerator } from "../dsp/noise";
import { SoundscapeGenerator } from "../dsp/soundscape";
import type { EnvironmentMix } from "../environment";
import type { SourceSpec } from "../source";

// Minimal ambient declarations for the AudioWorkletGlobalScope (not in lib.dom).
declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: new (options: { processorOptions?: unknown }) => unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor();
}

interface Options {
  source: SourceSpec;
  seed: number;
}

class SourceProcessor extends AudioWorkletProcessor {
  private readonly noise: NoiseGenerator[] = [];
  private readonly scape: SoundscapeGenerator | null = null;
  private reportedClips = 0;
  private frames = 0;

  constructor(options: { processorOptions?: unknown }) {
    super();
    const o = options.processorOptions as Options;
    this.port.onmessage = (event: MessageEvent<{ type: string; mix: EnvironmentMix }>) => {
      if (event.data.type === "mix" && event.data.mix) this.scape?.setMix(event.data.mix);
    };
    if (o.source.kind === "noise") {
      this.noise = [new NoiseGenerator(o.source.color, sampleRate, o.seed), new NoiseGenerator(o.source.color, sampleRate, o.seed ^ 0x9e3779b9)];
    } else if (o.source.kind === "soundscape") {
      this.scape = new SoundscapeGenerator(o.source.preset, sampleRate, o.seed);
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0];
    const l = out?.[0];
    const r = out?.[1] ?? l;
    if (!l || !r) return true;
    if (this.scape) this.scape.fill(l, r);
    else {
      this.noise[0]?.fill(l);
      if (r !== l) this.noise[1]?.fill(r);
    }
    this.frames += l.length;
    if (this.scape && this.frames >= sampleRate / 30) {
      this.frames = 0;
      this.port.postMessage({ type: "environment", state: this.scape.environment });
    }
    const clips = this.scape ? this.scape.clipCount : (this.noise[0]?.clipCount ?? 0) + (this.noise[1]?.clipCount ?? 0);
    if (clips !== this.reportedClips) {
      this.reportedClips = clips;
      this.port.postMessage({ type: "clip", count: clips }); // technical telemetry only
    }
    return true;
  }
}

registerProcessor("noise-processor", SourceProcessor);
