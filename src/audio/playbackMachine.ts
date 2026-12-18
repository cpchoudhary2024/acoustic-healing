/**
 * Playback state machine.
 * Audio truth comes from this state, never from button labels.
 *
 * Safety policy encoded here:
 *  - nothing plays without an explicit user PLAY/RESUME event (no autoplay);
 *  - after INTERRUPT the machine never resumes on its own; only a user RESUME does;
 *  - STOP is accepted from every active state and always leads to a faded ending.
 */

export type PlaybackState =
  | "idle"
  | "preflight"
  | "loading"
  | "ready"
  | "playing"
  | "pausing"
  | "paused"
  | "interrupted"
  | "resuming"
  | "ending"
  | "completed"
  | "error"
  | "unsupported";

export type EndReason = "timer" | "user-stop" | "discomfort";
export type InterruptReason = "os" | "device-change" | "hidden-suspend";

export type PlaybackEvent =
  | { type: "OPEN_PREFLIGHT" }
  | { type: "CONFIRM" }
  | { type: "LOADED" }
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "PAUSED" }
  | { type: "RESUME" }
  | { type: "RESUMED" }
  | { type: "INTERRUPT"; reason: InterruptReason }
  | { type: "STOP"; reason: EndReason }
  | { type: "ENDED" }
  | { type: "FAIL"; code: string }
  | { type: "UNSUPPORTED"; code: string }
  | { type: "RESET" };

export interface Machine {
  state: PlaybackState;
  endReason?: EndReason;
  interruptReason?: InterruptReason;
  /** Technical code only; never contains health information. */
  errorCode?: string;
}

export const initialMachine: Machine = { state: "idle" };

const STOPPABLE: ReadonlySet<PlaybackState> = new Set(["playing", "pausing", "paused", "interrupted", "resuming"]);

export function transition(m: Machine, e: PlaybackEvent): Machine {
  if (e.type === "FAIL") return { state: "error", errorCode: e.code };
  if (e.type === "UNSUPPORTED") return { state: "unsupported", errorCode: e.code };
  if (e.type === "RESET") return initialMachine;

  switch (m.state) {
    case "idle":
      if (e.type === "OPEN_PREFLIGHT") return { state: "preflight" };
      if (e.type === "CONFIRM") return { state: "loading" };
      break;
    case "preflight":
      if (e.type === "CONFIRM") return { state: "loading" };
      break;
    case "loading":
      if (e.type === "LOADED") return { state: "ready" };
      break;
    case "ready":
      if (e.type === "PLAY") return { state: "playing" };
      break;
    case "playing":
      if (e.type === "PAUSE") return { state: "pausing" };
      if (e.type === "INTERRUPT") return { state: "interrupted", interruptReason: e.reason };
      break;
    case "pausing":
      if (e.type === "PAUSED") return { state: "paused" };
      if (e.type === "INTERRUPT") return { state: "interrupted", interruptReason: e.reason };
      break;
    case "paused":
      if (e.type === "RESUME") return { state: "resuming" };
      break;
    case "interrupted":
      if (e.type === "RESUME") return { state: "resuming" };
      break;
    case "resuming":
      if (e.type === "RESUMED") return { state: "playing" };
      if (e.type === "INTERRUPT") return { state: "interrupted", interruptReason: e.reason };
      break;
    case "ending":
      if (e.type === "ENDED") return { state: "completed", endReason: m.endReason };
      break;
    case "completed":
    case "error":
    case "unsupported":
      break;
  }

  if (e.type === "STOP" && STOPPABLE.has(m.state)) return { state: "ending", endReason: e.reason };
  if (e.type === "ENDED" && m.state === "playing") return { state: "completed", endReason: "timer" };
  return m;
}

/** Tracks elapsed session time on the audio clock across pause/resume. */
export class SessionClock {
  private accumulated = 0;
  private runningSince: number | null = null;

  start(audioTime: number) {
    this.runningSince = audioTime;
  }
  pause(audioTime: number) {
    if (this.runningSince !== null) this.accumulated += Math.max(0, audioTime - this.runningSince);
    this.runningSince = null;
  }
  elapsed(audioTime: number): number {
    return this.accumulated + (this.runningSince === null ? 0 : Math.max(0, audioTime - this.runningSince));
  }
  get running() {
    return this.runningSince !== null;
  }
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return h ? `${h}:${mm}:${String(sec).padStart(2, "0")}` : `${mm}:${String(sec).padStart(2, "0")}`;
}

/** Spoken form for screen readers, e.g. "12 minutes 5 seconds". */
export function spokenDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} hour${h === 1 ? "" : "s"}`);
  if (m) parts.push(`${m} minute${m === 1 ? "" : "s"}`);
  if (sec || parts.length === 0) parts.push(`${sec} second${sec === 1 ? "" : "s"}`);
  return parts.join(" ");
}

/**
 * Relative volume taper: 0–100 → linear gain, 40 dB range. Relative digital level only.
 * The UI must never present this as dB SPL.
 */
export const VOLUME_RANGE_DB = 40;
export const DEFAULT_VOLUME = 40;
export function volumeToGain(v: number): number {
  const c = Math.min(100, Math.max(0, v));
  return c === 0 ? 0 : 10 ** (((c - 100) / 100) * (VOLUME_RANGE_DB / 20));
}
