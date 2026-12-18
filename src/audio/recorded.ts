/**
 * Recorded-environment playback.
 *
 * Two media elements stream the same long master and hand over to each other with an
 * equal-power crossfade at a fresh random offset each time, so a session of any length
 * never exposes a fixed loop point or repetition interval. Media elements stream (no
 * 200 MB+ decoded buffers on phones) and are the more reliable path for long,
 * backgrounded playback. Both route through the engine's graph (envelope → volume →
 * limiter), so fades, "too loud" and interruption handling are identical to generated sound.
 *
 * The crossfade shape and gains are scheduled on the audio clock; a light 250 ms poll
 * only decides *when* to start the next handover (ambience, not timing-critical).
 */
import { equalPowerCurve } from "./dsp/layers";

export interface RecordingItem {
  src: string;
  srcOpus: string;
  /** Duration of the delivery file in seconds (from the asset registry). */
  durationSec: number;
}

export interface RecordingSpec extends RecordingItem {
  /** Crossfade length, tuned per recording. */
  crossfadeSec: number;
  /**
   * Playlist mode (music): tracks play in order from their beginnings with a short
   * crossfade. Without tracks, the single recording loops from random offsets.
   */
  tracks?: RecordingItem[];
  /** Composed music: always start, and loop back, from the beginning. */
  fromStart?: boolean;
}

const CURVE_POINTS = 256;
/** A listener's jump (seek, next, previous) is a short crossfade, never a hard cut, so it cannot click. */
const JUMP_FADE_SEC = 0.6;
/** "Previous" restarts the current track if more than this much of it has played, like most players. */
const RESTART_THRESHOLD_SEC = 3;

export interface PlaybackPosition {
  playlist: boolean;
  track: number;
  trackCount: number;
  timeSec: number;
  durationSec: number;
}

/** Where a seek may land: never inside the closing crossfade, or the handover would fire at once. */
export function clampSeek(timeSec: number, durationSec: number, crossfadeSec: number): number {
  const max = Math.max(0, durationSec - crossfadeSec - 2);
  return Math.min(max, Math.max(0, timeSec));
}

/** Track a "previous" press should go to. */
export function previousTarget(track: number, timeSec: number, count: number): { track: number; timeSec: 0 } {
  if (timeSec > RESTART_THRESHOLD_SEC) return { track, timeSec: 0 };
  return { track: (track - 1 + count) % count, timeSec: 0 };
}
const PREPARE_TIMEOUT_MS = 15000;

interface Voice {
  el: HTMLAudioElement;
  gain: GainNode;
}

export class RecordedLayer {
  private readonly voices: [Voice, Voice];
  private current = 0;
  private poll: number | null = null;
  private handingOver = false;
  private running = false;
  private readonly items: RecordingItem[];
  private readonly playlist: boolean;
  private track = 0;
  private preloaded = -1;
  private pendingJump: { track: number; timeSec: number } | null = null;
  /** True during a listener jump's fade; the new voice is already "current" then. */
  private jumping = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly spec: RecordingSpec,
    private readonly onError: (code: string) => void,
  ) {
    this.playlist = Boolean(spec.tracks?.length);
    this.items = spec.tracks?.length ? spec.tracks : [spec];
    const url = pickFormat(this.items[0]!);
    const make = (): Voice => {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      el.src = url;
      el.addEventListener("error", () => onError("recording-load-failed"));
      const gain = new GainNode(ctx, { gain: 0 });
      ctx.createMediaElementSource(el).connect(gain).connect(out);
      return { el, gain };
    };
    this.voices = [make(), make()];
  }

  /** Resolves when the first voice can start without stalling (or after a timeout). */
  prepare(): Promise<void> {
    const el = this.voices[0].el;
    el.currentTime = this.startOffset();
    if (el.readyState >= 3) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const t = window.setTimeout(() => reject(new Error("recording-timeout")), PREPARE_TIMEOUT_MS);
      el.addEventListener(
        "canplay",
        () => {
          window.clearTimeout(t);
          resolve();
        },
        { once: true },
      );
    });
  }

  private startOffset(): number {
    return this.playlist || this.spec.fromStart ? 0 : this.randomOffset();
  }

  /** Random start point that always leaves at least a minute before the next handover. */
  private randomOffset(): number {
    const usable = Math.max(0, this.items[0]!.durationSec - this.spec.crossfadeSec - 60);
    const u = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 2 ** 32;
    return u * usable;
  }

  async play(): Promise<void> {
    const v = this.voices[this.current]!;
    v.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    v.gain.gain.setValueAtTime(1, this.ctx.currentTime);
    await v.el.play();
    const other = this.voices[1 - this.current]!;
    if (this.handingOver && other.el.paused) await other.el.play();
    this.running = true;
    this.startPoll();
  }

  pause() {
    this.running = false;
    this.stopPoll();
    for (const v of this.voices) v.el.pause();
  }

  private startPoll() {
    this.stopPoll();
    this.poll = window.setInterval(() => this.tick(), 250);
  }

  private stopPoll() {
    if (this.poll !== null) window.clearInterval(this.poll);
    this.poll = null;
  }

  private tick() {
    if (!this.running || this.handingOver) return;
    const cur = this.voices[this.current]!;
    const left = this.items[this.track]!.durationSec - cur.el.currentTime;
    const next = (this.track + 1) % this.items.length;
    // Playlist: load the next track 30 s early so the crossfade never waits on the network.
    if (this.playlist && left <= 30 && this.preloaded !== next) {
      const other = this.voices[1 - this.current]!;
      other.el.src = pickFormat(this.items[next]!);
      other.el.load();
      this.preloaded = next;
    }
    if (left <= this.spec.crossfadeSec + 1) void this.handover();
  }

  private async handover() {
    this.handingOver = true;
    const from = this.voices[this.current]!;
    const to = this.voices[1 - this.current]!;
    const next = (this.track + 1) % this.items.length;
    if (this.playlist && this.preloaded !== next) {
      to.el.src = pickFormat(this.items[next]!);
      this.preloaded = next;
    }
    to.el.currentTime = this.playlist || this.spec.fromStart ? 0 : this.randomOffset();
    try {
      await to.el.play();
    } catch {
      this.onError("recording-play-failed");
      return;
    }
    const now = this.ctx.currentTime;
    const d = this.spec.crossfadeSec;
    from.gain.gain.cancelScheduledValues(now);
    to.gain.gain.cancelScheduledValues(now);
    from.gain.gain.setValueCurveAtTime(equalPowerCurve(CURVE_POINTS, "out"), now, d);
    to.gain.gain.setValueCurveAtTime(equalPowerCurve(CURVE_POINTS, "in"), now, d);
    window.setTimeout(() => {
      from.el.pause();
      this.current = 1 - this.current;
      this.track = next;
      this.handingOver = false;
    }, (d + 0.25) * 1000);
  }

  position(): PlaybackPosition {
    return {
      playlist: this.playlist,
      track: ((this.targetTrack() % this.items.length) + this.items.length) % this.items.length,
      trackCount: this.items.length,
      timeSec: this.pendingJump && this.pendingJump.track === this.track ? this.pendingJump.timeSec : this.mediaTime(),
      durationSec: this.items[((this.targetTrack() % this.items.length) + this.items.length) % this.items.length]!.durationSec,
    };
  }

  /**
   * Move to a track and time. While playing, the other voice starts at the target and a
   * JUMP_FADE_SEC equal-power crossfade hands over; while paused, the current voice just moves.
   */
  async jump(track: number, timeSec: number): Promise<void> {
    // Mid-crossfade: remember only the latest request and run it when the fade completes.
    if (this.handingOver) { this.pendingJump = { track, timeSec }; return; }
    const index = ((track % this.items.length) + this.items.length) % this.items.length;
    const item = this.items[index]!;
    const at = clampSeek(timeSec, item.durationSec, this.spec.crossfadeSec);
    const url = pickFormat(item);
    if (!this.running) {
      const v = this.voices[this.current]!;
      if (index !== this.track) { v.el.src = url; this.preloaded = -1; }
      await whenSeekable(v.el);
      v.el.currentTime = at;
      this.track = index;
      return;
    }
    this.handingOver = true;
    const from = this.voices[this.current]!;
    const to = this.voices[1 - this.current]!;
    if (!to.el.currentSrc.endsWith(url.split("/").pop()!)) to.el.src = url;
    try {
      await whenSeekable(to.el);
      to.el.currentTime = at;
      await to.el.play();
    } catch {
      this.handingOver = false;
      this.onError("recording-play-failed");
      return;
    }
    const now = this.ctx.currentTime;
    from.gain.gain.cancelScheduledValues(now);
    to.gain.gain.cancelScheduledValues(now);
    from.gain.gain.setValueCurveAtTime(equalPowerCurve(CURVE_POINTS, "out"), now, JUMP_FADE_SEC);
    to.gain.gain.setValueCurveAtTime(equalPowerCurve(CURVE_POINTS, "in"), now, JUMP_FADE_SEC);
    this.current = 1 - this.current;
    this.track = index;
    this.preloaded = -1;
    this.jumping = true;
    window.setTimeout(() => {
      from.el.pause();
      this.jumping = false;
      this.handingOver = false;
      const queued = this.pendingJump;
      this.pendingJump = null;
      if (queued) void this.jump(queued.track, queued.timeSec);
    }, (JUMP_FADE_SEC + 0.1) * 1000);
  }

  /** The track the listener is heading to: a queued jump's target, else the playing track. */
  private targetTrack() { return this.pendingJump?.track ?? this.track; }
  seek(timeSec: number) { return this.jump(this.targetTrack(), timeSec); }
  next() { return this.jump(this.targetTrack() + 1, 0); }
  previous() {
    const t = previousTarget(this.targetTrack(), this.pendingJump ? 0 : this.mediaTime(), this.items.length);
    return this.jump(t.track, t.timeSec);
  }

  mediaTime(): number {
    const dominant=this.handingOver && !this.jumping && this.voices[1-this.current]!.gain.gain.value > this.voices[this.current]!.gain.gain.value ? 1-this.current : this.current;
    return this.voices[dominant]!.el.currentTime;
  }

  dispose() {
    this.pause();
    for (const v of this.voices) {
      v.el.removeAttribute("src");
      v.el.load();
      v.gain.disconnect();
    }
  }
}

function whenSeekable(el: HTMLAudioElement): Promise<void> {
  if (el.readyState >= 1) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error("recording-timeout")), PREPARE_TIMEOUT_MS);
    el.addEventListener("loadedmetadata", () => { window.clearTimeout(t); resolve(); }, { once: true });
  });
}

/**
 * Opus/WebM when the browser is confident it can play it: the Opus encodes measure cleaner at loop
 * joins than AAC in the delivery diagnostics; human listening acceptance remains pending.
 * AAC is the fallback when Opus/WebM support is not reported confidently.
 */
export function pickFormat(spec: Pick<RecordingSpec, "src" | "srcOpus">): string {
  const probe = document.createElement("audio");
  if (probe.canPlayType('audio/webm; codecs="opus"') === "probably") return spec.srcOpus;
  return spec.src;
}
