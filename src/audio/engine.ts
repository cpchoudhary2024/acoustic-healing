/**
 * Browser audio engine.
 *
 * Graph: source → envelope (session fades) → drift (fall-asleep fade) → volume (user) → safety limiter → destination
 *
 * - All scheduling that affects the signal (fades, session end) is on the audio clock.
 *   Wall-clock timers are never used to shape audio.
 * - Every level change is a ramp; nothing starts at non-zero gain.
 * - After any interruption the envelope is forced to zero and stays there until the
 *   user explicitly resumes, then it ramps up again (no level blast).
 * - No microphone access, no SPL inference.
 */
import { recordedWaveAt } from "./natureTimeline";
import { DEFAULT_ENVIRONMENT, type EnvironmentState, type EnvironmentMix } from "./environment";
import type { SourceSpec } from "./source";
import { RecordedLayer, type PlaybackPosition } from "./recorded";
import { driftCurve } from "./drift";
import type { EndReason, InterruptReason, PlaybackEvent } from "./playbackMachine";
import { SessionClock, volumeToGain } from "./playbackMachine";

export interface SessionSpec {
  title: string;
  source: SourceSpec;
  /** null = until the user stops (only when the record explicitly allows it). */
  durationSec: number | null;
  fadeInSec: number;
  fadeOutSec: number;
  /** Envelope dB offset applied to the generator's nominal level (≤ 0). */
  levelDb: number;
  seed?: number;
}

export const PAUSE_FADE_SEC = 0.4;
export const RESUME_FADE_SEC = 3;
export const DISCOMFORT_FADE_SEC = 0.25;
const RESUME_TIMEOUT_MS = 3000;
const VOLUME_SMOOTH_SEC = 0.08;
const WORKLET_URL = "/worklets/noise-processor.js";

type Listener = (e: PlaybackEvent) => void;

type AudioContextCtor = typeof AudioContext;

export function detectSupport(): { ok: true; Ctor: AudioContextCtor } | { ok: false; code: string } {
  if (typeof window === "undefined") return { ok: false, code: "no-window" };
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  const Ctor = window.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return { ok: false, code: "no-web-audio" };
  if (!("audioWorklet" in Ctor.prototype)) return { ok: false, code: "no-audioworklet" };
  return { ok: true, Ctor };
}

export class AudioSession {
  private ctx: AudioContext | null = null;
  private source: AudioWorkletNode | null = null;
  private environmentState: EnvironmentState = { ...DEFAULT_ENVIRONMENT };
  get environment(): EnvironmentState {
    return this.recording && this.spec.source.kind === "recording" && this.spec.source.src.includes("ocean-gylly-gentle") ? recordedWaveAt(this.recording.mediaTime()) : this.environmentState;
  }
  setEnvironmentMix(mix: EnvironmentMix) { this.source?.port.postMessage({ type: "mix", mix }); }
  private recording: RecordedLayer | null = null;
  private layers: RecordedLayer[] = [];
  private layerGains: GainNode[] = [];
  private layerWeights: number[] = [];
  setLayerMix(index: number, value: number) {
    if (!this.ctx || !this.layerGains[index]) return;
    this.layerWeights[index] = Math.max(0, Math.min(1, value));
    const gains = normalizedLayerGains(this.layerWeights);
    this.layerGains.forEach((node,i) => rampTo(node.gain,gains[i] ?? 0,this.ctx!.currentTime,VOLUME_SMOOTH_SEC));
  }
  private envelope: GainNode | null = null;
  private drift: GainNode | null = null;
  private volume: GainNode | null = null;
  private endMarker: ConstantSourceNode | null = null;
  private readonly clock = new SessionClock();
  private selfSuspending = false;
  private active = false;
  private stopping = false;
  private volumeValue: number;
  private readonly onDeviceChange = () => this.interrupt("device-change");

  constructor(
    private readonly spec: SessionSpec,
    private readonly emit: Listener,
    initialVolume: number,
  ) {
    this.volumeValue = initialVolume;
  }

  /** Must be called from a user gesture (browser autoplay policy, and our own no-autoplay rule). */
  async load(): Promise<void> {
    const support = detectSupport();
    if (!support.ok) {
      this.emit({ type: "UNSUPPORTED", code: support.code });
      return;
    }
    try {
      const ctx = new support.Ctor({ latencyHint: "playback" });
      this.ctx = ctx;
      const envelope = new GainNode(ctx, { gain: 0 });
      const drift = new GainNode(ctx, { gain: 1 });
      const volume = new GainNode(ctx, { gain: volumeToGain(this.volumeValue) });
      // Safety limiter only; at nominal level it should never engage.
      const limiter = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.2 });
      envelope.connect(drift).connect(volume).connect(limiter).connect(ctx.destination);
      this.drift = drift;

      const src = this.spec.source;
      if (src.kind === "blend") {
        this.layerWeights = src.layers.map(l => l.gain);
        const gains = normalizedLayerGains(this.layerWeights);
        this.layers = src.layers.map((layer,i) => {
          const gain = new GainNode(ctx, { gain: gains[i] });
          gain.connect(envelope);
          this.layerGains.push(gain);
          return new RecordedLayer(ctx, gain, layer.source, code => this.emit({ type: "FAIL", code }));
        });
        await Promise.all(this.layers.map(layer => layer.prepare()));
      } else if (src.kind === "recording") {
        // Music keeps its phrasing, but a soft night-mode compressor rounds off sudden
        // loud passages (a forte chord after a quiet bar) so they cannot startle a listener.
        const into = src.fromStart ? nightModeCompressor(ctx, envelope) : envelope;
        this.recording = new RecordedLayer(ctx, into, src, (code) => this.emit({ type: "FAIL", code }));
        await this.recording.prepare();
      } else {
        await ctx.audioWorklet.addModule(WORKLET_URL);
        const source = new AudioWorkletNode(ctx, "noise-processor", {
          numberOfInputs: 0,
          outputChannelCount: [2],
          processorOptions: { source: src, seed: this.spec.seed ?? (crypto.getRandomValues(new Uint32Array(1))[0] ?? 1) },
        });
        source.port.onmessage = (ev: MessageEvent<{ type: string; count: number; state?: EnvironmentState }>) => {
          if (ev.data.type === "environment" && ev.data.state) this.environmentState = ev.data.state;
          if (ev.data.type === "clip") console.warn(`[audio] limiter engaged (${ev.data.count} samples)`);
        };
        const head: AudioNode =
          src.kind === "noise" && src.lowpassHz ? source.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: src.lowpassHz, Q: Math.SQRT1_2 })) : source;
        head.connect(envelope);
        this.source = source;
      }
      this.envelope = envelope;
      this.volume = volume;

      ctx.onstatechange = () => this.handleContextState();
      navigator.mediaDevices?.addEventListener?.("devicechange", this.onDeviceChange);
      this.setupMediaSession();

      // Hold the context suspended until PLAY so nothing is audible before the user asks.
      this.selfSuspending = true;
      await ctx.suspend();
      this.selfSuspending = false;
      this.emit({ type: "LOADED" });
    } catch (err) {
      console.error("[audio] load failed", err instanceof Error ? err.name : "unknown");
      this.emit({ type: "FAIL", code: "load-failed" });
      await this.dispose();
    }
  }

  async play(): Promise<void> {
    await this.startRunning(this.spec.fadeInSec);
  }

  async resume(): Promise<void> {
    await this.startRunning(RESUME_FADE_SEC);
  }

  private async startRunning(fadeSec: number): Promise<void> {
    const ctx = this.ctx;
    const env = this.envelope;
    if (!ctx || !env) return;
    try {
      // A missing or broken output device can leave resume() pending forever; never leave the UI stuck.
      const resumed = await Promise.race([ctx.resume().then(() => true), new Promise<false>((r) => window.setTimeout(() => r(false), RESUME_TIMEOUT_MS))]);
      if (!resumed || ctx.state !== "running") {
        this.forceSilence();
        this.emit({ type: "FAIL", code: "audio-output-unavailable" });
        void this.dispose();
        return;
      }
      if (this.recording) await this.recording.play();
      await Promise.all(this.layers.map(layer => layer.play()));
      const now = ctx.currentTime;
      env.gain.cancelScheduledValues(now);
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(dbToGain(this.spec.levelDb), now + fadeSec);
      this.clock.start(now);
      this.active = true;
      this.scheduleEnd();
      this.setMediaState("playing");
      this.emit({ type: "RESUMED" });
    } catch {
      this.emit({ type: "FAIL", code: "resume-failed" });
    }
  }

  /** Session end is scheduled on the audio clock: fade-out ramp plus a marker node whose `ended` event fires at the end time. */
  private scheduleEnd() {
    const ctx = this.ctx;
    const env = this.envelope;
    if (!ctx || !env || this.spec.durationSec === null) return;
    const now = ctx.currentTime;
    const remaining = this.spec.durationSec - this.clock.elapsed(now);
    const endAt = now + Math.max(remaining, 0.05);
    const fadeStart = Math.max(now + 0.01, endAt - this.spec.fadeOutSec);
    // Anchor the fade start at the target level, then ramp to 0 by endAt.
    const level = dbToGain(this.spec.levelDb);
    if (fadeStart > now + this.spec.fadeInSec) env.gain.setValueAtTime(level, fadeStart);
    env.gain.linearRampToValueAtTime(0, endAt);

    this.clearEndMarker();
    const marker = new ConstantSourceNode(ctx, { offset: 0 });
    const sink = new GainNode(ctx, { gain: 0 });
    marker.connect(sink).connect(ctx.destination);
    marker.onended = () => {
      if (this.endMarker !== marker) return;
      this.finish("timer");
    };
    marker.start(now);
    marker.stop(endAt);
    this.endMarker = marker;
  }

  private clearEndMarker() {
    if (this.endMarker) {
      this.endMarker.onended = null;
      try {
        this.endMarker.stop();
      } catch {
        // stop() throws InvalidStateError if already stopped; nothing to clean up in that case.
      }
      this.endMarker.disconnect();
      this.endMarker = null;
    }
  }

  async pause(): Promise<void> {
    const ctx = this.ctx;
    const env = this.envelope;
    if (!ctx || !env) return;
    const now = ctx.currentTime;
    this.clearEndMarker();
    rampTo(env.gain, 0, now, PAUSE_FADE_SEC);
    this.clock.pause(now + PAUSE_FADE_SEC);
    this.active = false;
    if ((await this.waitAudioTime(now + PAUSE_FADE_SEC)) === "deadline") this.forceSilence();
    this.recording?.pause();
    this.layers.forEach(layer => layer.pause());
    this.selfSuspending = true;
    await ctx.suspend();
    this.selfSuspending = false;
    this.setMediaState("paused");
    this.emit({ type: "PAUSED" });
  }

  /** Immediate silence, then wait for the user. Called for OS interruptions and output-device changes. */
  interrupt(reason: InterruptReason) {
    const ctx = this.ctx;
    const env = this.envelope;
    if (!ctx || !env || !this.active) return;
    const now = ctx.currentTime;
    this.clearEndMarker();
    // Short ramp (not a step) to avoid a click if the context is still rendering.
    rampTo(env.gain, 0, now, 0.02);
    this.clock.pause(now);
    this.active = false;
    this.recording?.pause();
    this.layers.forEach(layer => layer.pause());
    this.setMediaState("paused");
    this.emit({ type: "INTERRUPT", reason });
    this.selfSuspending = true;
    ctx.suspend().finally(() => {
      this.selfSuspending = false;
    });
  }

  async stop(reason: EndReason): Promise<void> {
    const ctx = this.ctx;
    const env = this.envelope;
    if (!ctx || !env || this.stopping) return;
    this.stopping = true;
    this.emit({ type: "STOP", reason });
    this.clearEndMarker();
    if (ctx.state === "running") {
      const fade = reason === "discomfort" ? DISCOMFORT_FADE_SEC : this.spec.fadeOutSec;
      const now = ctx.currentTime;
      rampTo(env.gain, 0, now, Math.min(fade, 3));
      if ((await this.waitAudioTime(now + Math.min(fade, 3))) === "deadline") this.forceSilence();
    }
    this.finish(reason);
  }

  private finish(reason: EndReason) {
    this.active = false;
    if (reason === "timer") this.emit({ type: "STOP", reason });
    this.emit({ type: "ENDED" });
    void this.dispose();
  }

  setVolume(v: number) {
    this.volumeValue = v;
    const ctx = this.ctx;
    if (!ctx || !this.volume) return;
    rampTo(this.volume.gain, volumeToGain(v), ctx.currentTime, VOLUME_SMOOTH_SEC);
  }

  /** Position in the current recording; null for generated sound, which has no timeline. */
  position(): PlaybackPosition | null {
    return this.recording?.position() ?? null;
  }
  seek(timeSec: number) { return this.recording?.seek(timeSec); }
  nextTrack() { return this.recording?.next(); }
  previousTrack() { return this.recording?.previous(); }

  /**
   * Fall-asleep fade over `minutes`, on the audio clock: it pauses with the session and
   * leaves the user's volume control untouched.
   */
  startDrift(minutes: number) {
    const ctx = this.ctx, g = this.drift?.gain;
    if (!ctx || !g) return;
    const now = ctx.currentTime;
    const from = g.value;
    // Clear everything, including a curve already in progress (cancelAndHoldAtTime is not in Firefox).
    g.cancelScheduledValues(0);
    g.setValueAtTime(from, now);
    g.setValueCurveAtTime(driftCurve(512, from), now + 0.05, minutes * 60);
  }

  /** Back to full level over two seconds. */
  cancelDrift() {
    const ctx = this.ctx, g = this.drift?.gain;
    if (!ctx || !g) return;
    const now = ctx.currentTime;
    const current = g.value;
    g.cancelScheduledValues(0);
    g.setValueAtTime(current, now);
    g.linearRampToValueAtTime(1, now + 2);
  }

  elapsedSec(): number {
    return this.ctx ? this.clock.elapsed(this.ctx.currentTime) : 0;
  }

  private handleContextState() {
    const ctx = this.ctx;
    if (!ctx || this.selfSuspending) return;
    // Safari reports "interrupted"; other engines report "suspended" when the OS takes audio focus.
    if (ctx.state !== "running" && this.active) this.interrupt("os");
  }

  /**
   * Resolves when the audio clock reaches `t` (a silent scheduled node, not setTimeout).
   * Safety net: if the audio clock stalls (seen in headless Firefox, and possible on a
   * suspended or broken output device), a wall-clock deadline resolves it anyway, so a
   * stop can never hang. The deadline never shapes audio; callers force silence on it.
   */
  private waitAudioTime(t: number): Promise<"audio-clock" | "deadline"> {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return Promise.resolve("audio-clock");
    const seconds = Math.max(0, t - ctx.currentTime);
    return new Promise((resolve) => {
      let done = false;
      const finish = (how: "audio-clock" | "deadline") => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve(how);
      };
      const timer = window.setTimeout(() => finish("deadline"), seconds * 1000 + 750);
      const n = new ConstantSourceNode(ctx, { offset: 0 });
      const sink = new GainNode(ctx, { gain: 0 });
      n.connect(sink).connect(ctx.destination);
      n.onended = () => {
        n.disconnect();
        finish("audio-clock");
      };
      n.start();
      n.stop(Math.max(t, ctx.currentTime));
    });
  }

  /** Immediate hard silence: used only when the audio clock failed to complete a fade. */
  private forceSilence() {
    const ctx = this.ctx;
    if (!ctx || !this.envelope) return;
    this.envelope.gain.cancelScheduledValues(0);
    this.envelope.gain.value = 0;
    console.warn("[audio] audio clock stalled; forced silence");
  }

  private setupMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({ title: this.spec.title, artist: "Acoustic Healing" });
      ms.setActionHandler("play", () => this.emit({ type: "RESUME" }));
      ms.setActionHandler("pause", () => this.emit({ type: "PAUSE" }));
      ms.setActionHandler("stop", () => void this.stop("user-stop"));
    } catch (err) {
      // Some browsers expose mediaSession but reject individual actions; controls stay in-page.
      console.warn("[audio] media session partially unsupported", err instanceof Error ? err.name : "unknown");
    }
  }

  private setMediaState(state: MediaSessionPlaybackState) {
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = state;
  }

  async dispose(): Promise<void> {
    this.clearEndMarker();
    navigator.mediaDevices?.removeEventListener?.("devicechange", this.onDeviceChange);
    if ("mediaSession" in navigator) {
      for (const a of ["play", "pause", "stop"] as const) {
        try {
          navigator.mediaSession.setActionHandler(a, null);
        } catch {
          // Unsupported action; nothing was registered.
        }
      }
      navigator.mediaSession.playbackState = "none";
    }
    this.source?.disconnect();
    this.recording?.dispose();
    this.layers.forEach(layer => layer.dispose());
    this.layerGains.forEach(node => node.disconnect());
    this.layers = [];
    this.layerGains = [];
    this.recording = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== "closed") await ctx.close();
  }
}

function dbToGain(db: number): number {
  return 10 ** (Math.min(0, db) / 20);
}

/** Click-free ramp from the current value. */
function rampTo(param: AudioParam, target: number, now: number, seconds: number) {
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(target, now + Math.max(seconds, 0.005));
}

/** Attenuation only, including correlated recordings: summed linear gain never exceeds one. */
export function normalizedLayerGains(weights: number[]): number[] {
  const bounded = weights.map(w => Number.isFinite(w) ? Math.max(0, Math.min(1,w)) : 0);
  const divisor = Math.max(1,bounded.reduce((sum,w) => sum+w,0));
  return bounded.map(w => w/divisor);
}

/** Gentle downward compression for music: slow enough to keep it natural, firm enough to tame jumps. */
export const NIGHT_MODE = { threshold: -36, knee: 6, ratio: 6, attack: 0.015, release: 0.9 } as const;
function nightModeCompressor(ctx: BaseAudioContext, out: AudioNode): AudioNode {
  const comp = new DynamicsCompressorNode(ctx, NIGHT_MODE);
  comp.connect(out);
  return comp;
}
