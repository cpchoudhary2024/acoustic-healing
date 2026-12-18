"use client";

import { useCallback, useEffect, useState } from "react";
import type { SceneKind } from "@/visuals/scenes";
import { EnvironmentCard } from "./EnvironmentCard";
import { usePreferences } from "./PreferencesProvider";

export interface HeroSlide {
  id: string;
  name: string;
  scene: SceneKind;
  eyebrow: string;
  note: string;
}

export const ROTATE_MS = 3000;
/** Slower, fade-only rotation when the visitor prefers reduced motion. */
export const ROTATE_MS_REDUCED = 6000;

function useSystemReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return reduce;
}

/**
 * Featured environments that cross-fade every few seconds, with a pause control (WCAG 2.2.2).
 * Rotation stops while keyboard focus is inside. With reduced motion it is a slower plain
 * fade with no zoom; low-stimulation mode keeps it still.
 */
export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const { prefs } = usePreferences();
  const systemReduce = useSystemReducedMotion();
  const still = prefs.lowStimulation;
  const reduced = prefs.reduceMotion === "on" || systemReduce;
  const interval = reduced ? ROTATE_MS_REDUCED : ROTATE_MS;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const rotating = !still && !paused && !focused && slides.length > 1;

  const go = useCallback((i: number) => setActive((i + slides.length) % slides.length), [slides.length]);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => go(active + 1), interval);
    return () => window.clearTimeout(timer);
  }, [rotating, active, go, interval]);

  return (
    <section
      className="hero-carousel"
      data-reduced={reduced || undefined}
      aria-roledescription="carousel"
      aria-label="Featured environments"
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setFocused(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
    >
      <div className="hero-slides">
        {slides.map((s, i) => (
          <div
            key={s.id}
            className="hero-slide"
            data-active={i === active}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}: ${s.name}`}
            aria-hidden={i !== active}
            inert={i !== active}
          >
            <EnvironmentCard id={s.id} name={s.name} scene={s.scene} hero eyebrow={s.eyebrow} note={s.note} priority={i === 0} />
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <>
          <button type="button" className="hero-arrow hero-arrow-prev" aria-label="Previous scene" onClick={() => go(active - 1)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="hero-arrow hero-arrow-next" aria-label="Next scene" onClick={() => go(active + 1)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        <div className="hero-controls">
          {!still && (
            <button type="button" className="hero-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label="Pause slideshow">
              {paused
                ? <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
                : <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>}
            </button>
          )}
          <div className="hero-dots">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className="hero-dot"
                aria-current={i === active || undefined}
                aria-label={`Show ${s.name}`}
                onClick={() => go(i)}
                data-running={rotating && i === active}
              />
            ))}
          </div>
        </div>
        </>
      )}
    </section>
  );
}
