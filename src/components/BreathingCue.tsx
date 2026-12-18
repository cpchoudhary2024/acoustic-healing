"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Optional breathing guide. Off by default; visual only, never touches the audio graph.
 * Phase derives from the session's audio clock (which stops during pause), so pause
 * freezes the guide and resume continues without catch-up. rAF only draws that phase.
 */
export type Pace = { id: string; label: string; hint: string; inSec: number; holdSec?: number; outSec: number; restSec?: number };
export const PACES: Pace[] = [
  { id: "even", label: "Even", hint: "4 in · 4 out", inSec: 4, outSec: 4 },
  { id: "longer-out", label: "Unwind", hint: "4 in · 6 out", inSec: 4, outSec: 6 },
  { id: "slow", label: "Slow", hint: "5 in · 5 out", inSec: 5, outSec: 5 },
  { id: "box", label: "Box", hint: "4 · hold · 4 · hold", inSec: 4, holdSec: 4, outSec: 4, restSec: 4 },
];
export const GUIDE_MINUTES = [0, 2, 5, 10] as const;
type GuideMinutes = (typeof GUIDE_MINUTES)[number];

export type BreathStep = "in" | "hold" | "out" | "rest";

export function cycleLength(p: Pace): number {
  return p.inSec + (p.holdSec ?? 0) + p.outSec + (p.restSec ?? 0);
}

function stepLength(p: Pace, step: BreathStep): number {
  return step === "in" ? p.inSec : step === "out" ? p.outSec : step === "hold" ? p.holdSec ?? 0 : p.restSec ?? 0;
}

/** Pure phase function: exported for tests. */
export function breathPhase(elapsedSinceStart: number, pace: Pace): { phase: BreathStep; progress: number } {
  const cycle = cycleLength(pace);
  let t = ((elapsedSinceStart % cycle) + cycle) % cycle;
  for (const phase of ["in", "hold", "out", "rest"] as const) {
    const len = stepLength(pace, phase);
    if (len > 0 && t < len) return { phase, progress: t / len };
    t -= len;
  }
  return { phase: "in", progress: 0 };
}

const WORDS: Record<BreathStep, string> = { in: "Breathe in", hold: "Hold", out: "Breathe out", rest: "Hold" };

type Props = { clock: () => number; running: boolean; reducedMotion: boolean; initialOn?: boolean; visible?: boolean; open?: boolean; panelId?: string; docked?: boolean };

export function BreathingCue({ clock, running, reducedMotion, initialOn = false, visible = true, open = false, panelId, docked = false }: Props) {
  const [paceId, setPaceId] = useState<string>(initialOn ? "longer-out" : "off");
  const [minutes, setMinutes] = useState<GuideMinutes>(0);
  const [step, setStep] = useState<BreathStep>("in");
  const [count, setCount] = useState(1);
  const [secLeft, setSecLeft] = useState(0);
  const [done, setDone] = useState(false);
  const ringRef = useRef<HTMLDivElement>(null);
  const inlineRef = useRef<HTMLDivElement>(null);
  const startRef = useRef(0);
  const pace = PACES.find((p) => p.id === paceId);

  useEffect(() => {
    if (!pace) return;
    startRef.current = clock(); // a new pace or length starts a fresh guide
  }, [pace, minutes, clock]);

  useEffect(() => {
    if (reducedMotion) for (const r of [ringRef.current, inlineRef.current]) if (r) r.style.transform = "";
    if (!pace || done || !running || !visible) return;
    let raf = 0;
    const cycle = cycleLength(pace);
    const draw = () => {
      if (document.hidden) { raf = requestAnimationFrame(draw); return; }
      const t = clock() - startRef.current;
      if (minutes > 0 && t >= minutes * 60) { setDone(true); return; }
      const { phase, progress } = breathPhase(t, pace);
      setStep((prev) => (prev === phase ? prev : phase));
      const n = Math.floor(t / cycle) + 1;
      setCount((prev) => (prev === n ? prev : n));
      const left = Math.max(1, Math.ceil(stepLength(pace, phase) * (1 - progress)));
      setSecLeft((prev) => (prev === left ? prev : left));
      if (!reducedMotion) {
        const eased = 0.5 - Math.cos(Math.PI * progress) / 2;
        const level = phase === "in" ? eased : phase === "hold" ? 1 : phase === "out" ? 1 - eased : 0;
        const scale = `scale(${(1 + 0.22 * level).toFixed(4)})`;
        for (const r of [ringRef.current, inlineRef.current]) if (r) r.style.transform = scale;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [pace, running, clock, reducedMotion, visible, minutes, done]);

  function choosePace(id: string) { setPaceId(id); setDone(false); }
  function chooseMinutes(m: GuideMinutes) { setMinutes(m); setDone(false); }

  return (
    <>
      <div id={panelId} className="dock-panel breath-panel" hidden={!open}>
        <div className="seg" role="radiogroup" aria-label="Breathing pace">
          {[{ id: "off", label: "Off", hint: "" }, ...PACES].map((p) => (
            <label key={p.id} className="seg-option">
              <input type="radio" name="breath-pace" checked={paceId === p.id} onChange={() => choosePace(p.id)} />
              <span>{p.label}{p.hint && <small>{p.hint}</small>}</span>
            </label>
          ))}
        </div>
        <div className="seg seg-small" role="radiogroup" aria-label="Guide length">
          {GUIDE_MINUTES.map((m) => (
            <label key={m} className="seg-option">
              <input type="radio" name="breath-length" checked={minutes === m} onChange={() => chooseMinutes(m)} disabled={!pace} />
              <span>{m === 0 ? "Keep going" : `${m} min`}</span>
            </label>
          ))}
        </div>
        {pace && !done && (
          <div className="breath-inline" aria-hidden="true" data-step={step}>
            <div className="breath-stage"><div ref={inlineRef} className="breath-ring" /><span className="breath-count">{running ? secLeft : ""}</span></div>
            <div><p className="breath-label m-0">{running ? WORDS[step] : "Paused"}</p>{running && <p className="breath-meta m-0">Breath {count}</p>}</div>
          </div>
        )}
        <p className="meta m-0">Follow the circle at whatever depth feels easy. If a count feels like a strain, choose a shorter one or turn it off.</p>
        {done && <p className="meta m-0" role="status">{minutes} minutes done. The sound carries on.</p>}
      </div>
      {pace && !done && visible && typeof document !== "undefined" && createPortal(
        <div className={`breath-float${docked ? " is-docked" : ""}`} aria-hidden="true" data-step={step}>
          <div className="breath-stage">
            <div ref={ringRef} className="breath-ring" />
            <span className="breath-count">{running ? secLeft : ""}</span>
          </div>
          <p className="breath-label m-0">{running ? WORDS[step] : "Paused"}</p>
          {running && <p className="breath-meta m-0">Breath {count}</p>}
        </div>,
        document.body,
      )}
    </>
  );
}
