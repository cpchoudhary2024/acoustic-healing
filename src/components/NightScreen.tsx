"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type WakeLockSentinelLike = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } };

/**
 * Bedside / TV night screen: near-black, a dim slow-drifting clock (no burn-in),
 * and optionally keeps the screen awake (Screen Wake Lock API, feature-detected).
 * Audio is unaffected. Any key or tap exits.
 */
export function NightScreen({ title, playing, status, onExit, keepAwake }: { title: string; playing: boolean; status: string; onExit: () => void; keepAwake: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [pos, setPos] = useState(0);
  const exitRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    exitRef.current?.focus();
    const tick = window.setInterval(() => setNow(new Date()), 15_000);
    const drift = window.setInterval(() => setPos((p) => (p + 1) % 6), 120_000);
    const onKey = () => onExit();
    window.addEventListener("keydown", onKey);
    return () => { window.clearInterval(tick); window.clearInterval(drift); window.removeEventListener("keydown", onKey); };
  }, [onExit]);

  useEffect(() => {
    if (!keepAwake) return;
    const nav = navigator as WakeLockNavigator;
    if (!nav.wakeLock) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const s = await nav.wakeLock!.request("screen");
        if (cancelled) void s.release(); else sentinel = s;
      } catch (e) {
        console.warn("Screen wake lock unavailable", e);
      }
    };
    // The browser drops the lock when the tab is hidden; take it again on return.
    const onVisible = () => { if (document.visibilityState === "visible") void acquire(); };
    void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVisible); void sentinel?.release(); };
  }, [keepAwake]);

  const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return createPortal(
    <div className="night-screen" role="dialog" aria-modal="true" aria-label="Night screen" onClick={onExit}>
      <div className={`night-clock night-pos-${pos}`}>
        <p className="night-time m-0">{time}</p>
        <p className="night-title m-0">{title} · {playing ? "playing" : status.toLowerCase() || "paused"}</p>
      </div>
      <button ref={exitRef} type="button" className="night-exit" onClick={onExit}>Tap or press any key to return</button>
    </div>,
    document.body,
  );
}
