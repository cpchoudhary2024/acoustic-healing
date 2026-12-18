import { describe, expect, it } from "vitest";
import { SessionClock, formatClock, initialMachine, spokenDuration, transition, volumeToGain, type Machine, type PlaybackEvent } from "@/audio/playbackMachine";

const run = (events: PlaybackEvent[], from: Machine = initialMachine) => events.reduce(transition, from);

describe("playback state machine", () => {
  it("follows the happy path to completion", () => {
    const m = run([{ type: "OPEN_PREFLIGHT" }, { type: "CONFIRM" }, { type: "LOADED" }, { type: "PLAY" }, { type: "STOP", reason: "timer" }, { type: "ENDED" }]);
    expect(m).toEqual({ state: "completed", endReason: "timer" });
  });

  it("never starts playing without an explicit PLAY (no autoplay)", () => {
    const m = run([{ type: "CONFIRM" }, { type: "LOADED" }, { type: "RESUME" }, { type: "RESUMED" }]);
    expect(m.state).toBe("ready");
  });

  it("does not leave 'interrupted' on its own", () => {
    let m = run([{ type: "CONFIRM" }, { type: "LOADED" }, { type: "PLAY" }, { type: "INTERRUPT", reason: "os" }]);
    expect(m.state).toBe("interrupted");
    for (const e of [{ type: "RESUMED" }, { type: "LOADED" }, { type: "PLAY" }, { type: "PAUSED" }] as PlaybackEvent[]) {
      m = transition(m, e);
      expect(m.state).toBe("interrupted");
    }
    m = run([{ type: "RESUME" }, { type: "RESUMED" }], m);
    expect(m.state).toBe("playing");
  });

  it("accepts STOP from every active state", () => {
    const active: Machine[] = [
      { state: "playing" },
      { state: "pausing" },
      { state: "paused" },
      { state: "interrupted", interruptReason: "device-change" },
      { state: "resuming" },
    ];
    for (const m of active) expect(transition(m, { type: "STOP", reason: "discomfort" })).toEqual({ state: "ending", endReason: "discomfort" });
  });

  it("ignores STOP when nothing is playing", () => {
    expect(transition({ state: "ready" }, { type: "STOP", reason: "user-stop" }).state).toBe("ready");
  });

  it("FAIL and UNSUPPORTED override any state with a technical code", () => {
    expect(transition({ state: "playing" }, { type: "FAIL", code: "ctx-closed" })).toEqual({ state: "error", errorCode: "ctx-closed" });
    expect(transition({ state: "idle" }, { type: "UNSUPPORTED", code: "no-audioworklet" }).state).toBe("unsupported");
  });
});

describe("SessionClock", () => {
  it("excludes paused time", () => {
    const c = new SessionClock();
    c.start(10);
    c.pause(70); // 60 s
    expect(c.elapsed(500)).toBe(60);
    c.start(100);
    expect(c.elapsed(130)).toBe(90);
  });
});

describe("formatting", () => {
  it("formats clocks", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(605)).toBe("10:05");
    expect(formatClock(3725)).toBe("1:02:05");
  });
  it("speaks durations", () => {
    expect(spokenDuration(725)).toBe("12 minutes 5 seconds");
    expect(spokenDuration(3600)).toBe("1 hour");
    expect(spokenDuration(0)).toBe("0 seconds");
  });
});

describe("volume taper", () => {
  it("is monotonic, silent at 0, unity at 100, never above unity", () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(100)).toBe(1);
    expect(volumeToGain(150)).toBe(1);
    let prev = 0;
    for (let v = 1; v <= 100; v++) {
      const g = volumeToGain(v);
      expect(g).toBeGreaterThan(prev);
      prev = g;
    }
  });
});
