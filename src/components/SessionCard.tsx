"use client";
import { useState } from "react";
import { natureMedia } from "@/visuals/media";
import { NatureScene } from "./NatureScene";
import { LivingScene } from "./LivingScene";
import { sceneForSession } from "@/visuals/scenes";
import Link from "next/link";
import { durationSummary, type PlayableSession } from "@/domain/session";
import { EvidenceBadge } from "./EvidenceBadge";

export function SessionCard({ s, headingLevel = 3 }: { s: PlayableSession; headingLevel?: 2 | 3 }) {
  const [preview, setPreview] = useState(false);
  const scene = s.lane === "wellness" ? sceneForSession(s.id, s.category) : null;
  const media = natureMedia(s.id);
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="card session-card" onPointerEnter={() => setPreview(true)} onPointerLeave={() => setPreview(false)} onFocus={() => setPreview(true)} onBlur={() => setPreview(false)}>
      {(scene || media) && <div className="library-scene">{media ? <NatureScene media={media} running={preview} quality="battery" /> : scene && <LivingScene kind={scene} running={preview} quality="battery" />}</div>}
      <H className="card-title">
        <Link href={`/session/${s.id}`}>{s.name}</Link>
      </H>
      <p className="purpose">{s.purpose}</p>
      <EvidenceBadge status={s.lane === "wellness" ? "wellness" : "not-reviewed"} />
      <ul className="meta-list">
        <li>{durationSummary(s)}</li>
        <li>{s.deliveryLabel}</li>
      </ul>
    </article>
  );
}

export function SessionList({ sessions, label }: { sessions: PlayableSession[]; label: string }) {
  return (
    <section aria-label={label}>
      <ul className="grid grid-2 plain-list">
        {sessions.map((s) => (
          <li key={s.id}>
            <SessionCard s={s} />
          </li>
        ))}
      </ul>
    </section>
  );
}
