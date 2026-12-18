"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SceneKind } from "@/visuals/scenes";
import { natureMedia } from "@/visuals/media";
import { NatureScene } from "./NatureScene";
import { LivingScene } from "./LivingScene";
import { usePreferences } from "./PreferencesProvider";
import styles from "./EnvironmentCard.module.css";
interface Props {
  id: string;
  name: string;
  scene: SceneKind;
  variant?: number;
  hero?: boolean;
  eyebrow?: string;
  note?: string;
  /** Load the poster eagerly (the first visible hero only). */
  priority?: boolean;
}

export function EnvironmentCard({ id, name, scene, variant = 0, hero = false, eyebrow = "Tonight's escape", note = "Somewhere quieter.", priority = hero }: Props) {
  const [preview, setPreview] = useState(false);
  const { prefs } = usePreferences();
  const media = natureMedia(id);
  useEffect(() => {
    if (!preview) return;
    // Safari pointer clicks need not focus a button. Escape must still stop motion.
    const stop = (event: KeyboardEvent) => { if (event.key === "Escape") setPreview(false); };
    window.addEventListener("keydown", stop);
    return () => window.removeEventListener("keydown", stop);
  }, [preview]);
  return <div className={`environment-card ${hero ? "environment-hero" : ""}`} onPointerLeave={() => setPreview(false)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPreview(false); }}>
    <Link href={`/session/${id}`} className={styles.destination}>
    {media ? <NatureScene media={media} running={preview} quality={hero ? "balanced" : "battery"} priority={priority} /> : <LivingScene kind={scene} running={preview} quality="battery" variant={variant} />}
    <div className="environment-card-copy">
      {hero && <p className="escape-eyebrow">{eyebrow}</p>}
      {hero && <span className="hero-note">{note}</span>}
      {hero ? <h1>{name}</h1> : <h3>{name}</h3>}
      {media && <p className="environment-mood">{media.mood}</p>}
      <span className={hero ? "enter-pill" : "card-listen"}>{hero ? "Enter environment →" : "Listen →"}</span>
    </div>
    </Link>
    {!prefs.lowStimulation && prefs.reduceMotion !== "on" && <button type="button" className={styles.preview} aria-label={`Preview scene for ${name}`} aria-pressed={preview} onClick={() => setPreview(value => !value)}>
      <span aria-hidden="true">{preview ? "Ⅱ" : "▷"}</span> {preview ? "Stop preview" : "Preview scene"}<span className="visually-hidden"> · silent</span>
    </button>}
  </div>;
}
