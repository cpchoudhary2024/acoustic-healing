"use client";
import { useEffect, useId, useState } from "react";
import type { PlaybackPosition } from "@/audio/recorded";

const SKIP_SEC = 15;

const SkipIcon = ({ back }: { back?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g fill="currentColor" transform={back ? "matrix(-1 0 0 1 24 0)" : undefined}><path d="M5 5.5v13l10-6.5z" /><rect x="16.5" y="5.5" width="2.5" height="13" rx="1" /></g>
  </svg>
);

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

interface Props {
  read: () => PlaybackPosition | null;
  titles: readonly string[];
  onSeek: (sec: number) => void;
  onNext: () => void;
  onPrevious: () => void;
}

/** Seek bar, ±15 s and previous/next for music playlists. Loops and generated sound get none. */
export function Transport({ read, titles, onSeek, onNext, onPrevious }: Props) {
  const [pos, setPos] = useState<PlaybackPosition | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const id = useId();

  useEffect(() => {
    const tick = () => { if (!document.hidden) setPos(read()); };
    tick();
    const t = window.setInterval(tick, 500);
    return () => window.clearInterval(t);
  }, [read]);

  if (!pos) return null;
  const time = scrub ?? pos.timeSec;
  const title = titles[pos.track];
  // Show the new position at once; the engine catches up within one crossfade.
  const seekTo = (sec: number) => {
    const t = Math.min(pos.durationSec, Math.max(0, sec));
    setPos({ ...pos, timeSec: t });
    onSeek(t);
  };
  const commit = () => { if (scrub !== null) { seekTo(scrub); setScrub(null); } };

  return (
    <div className="transport" role="group" aria-label="Track controls">
      <p className="transport-track m-0" aria-live="polite">
        {pos.trackCount > 1 && <span className="transport-count">Track {pos.track + 1} of {pos.trackCount}</span>}
        {title && <span className="transport-title">{title}</span>}
      </p>
      <div className="transport-seek">
        <span className="transport-time" aria-hidden="true">{formatTime(time)}</span>
        <label htmlFor={id} className="visually-hidden">Position in track</label>
        <input
          id={id} type="range" min={0} max={Math.floor(pos.durationSec)} step={5} value={Math.floor(time)}
          aria-valuetext={`${formatTime(time)} of ${formatTime(pos.durationSec)}`}
          onChange={(e) => setScrub(Number(e.target.value))}
          onPointerUp={commit} onKeyUp={commit} onBlur={commit}
        />
        <span className="transport-time" aria-hidden="true">{formatTime(pos.durationSec)}</span>
      </div>
      <div className="transport-buttons">
        {pos.trackCount > 1 && <button type="button" className="btn btn-quiet" onClick={onPrevious} aria-label="Previous track"><SkipIcon back /></button>}
        <button type="button" className="btn btn-quiet" onClick={() => seekTo(pos.timeSec - SKIP_SEC)} aria-label={`Back ${SKIP_SEC} seconds`}>−{SKIP_SEC}s</button>
        <button type="button" className="btn btn-quiet" onClick={() => seekTo(pos.timeSec + SKIP_SEC)} aria-label={`Forward ${SKIP_SEC} seconds`}>+{SKIP_SEC}s</button>
        {pos.trackCount > 1 && <button type="button" className="btn btn-quiet" onClick={onNext} aria-label="Next track"><SkipIcon /></button>}
      </div>
    </div>
  );
}
