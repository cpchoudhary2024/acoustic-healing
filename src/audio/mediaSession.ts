"use client";
import { useEffect, useRef } from "react";

export interface MediaSessionControls {
  title: string;
  artwork?: string;
  /** "playing" | "paused" | "none" as the OS should show it. */
  playback: MediaSessionPlaybackState;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  /** Playlists only: track skipping and seeking from headphones, lock screen or TV remote. */
  onNext?: () => void;
  onPrevious?: () => void;
  onSeek?: (sec: number) => void;
  readPosition?: () => { timeSec: number; durationSec: number } | null;
}

const SKIP_SEC = 15;

/** Maps the player's state to the OS media-session playback state. Pure, for tests. */
export function playbackFor(state: string): MediaSessionPlaybackState {
  if (state === "playing" || state === "resuming") return "playing";
  if (state === "paused" || state === "pausing" || state === "interrupted") return "paused";
  return "none";
}

/**
 * Lock-screen, headphone-button, Bluetooth, car and smart-TV controls via the Media Session API.
 * Feature-detected: does nothing where unsupported. Never starts playback by itself: only answers
 * a play action the listener pressed on their own device.
 */
export function useMediaSession(c: MediaSessionControls, enabled: boolean) {
  const handlers = useRef(c);
  useEffect(() => { handlers.current = c; });
  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({
      title: c.title,
      artist: "Acoustic Healing",
      artwork: c.artwork ? [{ src: c.artwork, sizes: "1280x720", type: "image/jpeg" }] : [{ src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" }],
    });
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => { try { ms.setActionHandler(a, h); } catch { /* action unsupported on this platform */ } };
    set("play", () => handlers.current.onPlay());
    set("pause", () => handlers.current.onPause());
    set("stop", () => handlers.current.onStop());
    const h = handlers.current;
    const seekable = Boolean(h.onSeek && h.readPosition);
    set("nexttrack", h.onNext ? () => handlers.current.onNext?.() : null);
    set("previoustrack", h.onPrevious ? () => handlers.current.onPrevious?.() : null);
    const nudge = (d: number) => { const p = handlers.current.readPosition?.(); if (p) handlers.current.onSeek?.(p.timeSec + d); };
    set("seekforward", seekable ? (e) => nudge(e.seekOffset ?? SKIP_SEC) : null);
    set("seekbackward", seekable ? (e) => nudge(-(e.seekOffset ?? SKIP_SEC)) : null);
    set("seekto", seekable ? (e) => { if (e.seekTime != null) handlers.current.onSeek?.(e.seekTime); } : null);
    let posTimer: number | null = null;
    if (seekable && ms.setPositionState) posTimer = window.setInterval(() => {
      const p = handlers.current.readPosition?.();
      if (p && p.durationSec > 0) try { ms.setPositionState({ duration: p.durationSec, position: Math.min(p.timeSec, p.durationSec), playbackRate: 1 }); } catch { /* invalid state on some platforms */ }
    }, 1000);
    return () => {
      if (posTimer !== null) window.clearInterval(posTimer);
      for (const a of ["play", "pause", "stop", "nexttrack", "previoustrack", "seekforward", "seekbackward", "seekto"] as MediaSessionAction[]) set(a, null);
      ms.metadata = null; ms.playbackState = "none";
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers are read through a ref; only presence matters
  }, [enabled, c.title, c.artwork, Boolean(c.onNext)]);
  useEffect(() => {
    if (enabled && typeof navigator !== "undefined" && "mediaSession" in navigator) navigator.mediaSession.playbackState = c.playback;
  }, [enabled, c.playback]);
}
