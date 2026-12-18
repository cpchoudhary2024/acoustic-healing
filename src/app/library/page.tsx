import type { Metadata } from "next";
import { wellness, playable } from "@/domain/registry";
import { SessionList } from "@/components/SessionCard";
import type { PlayableSession } from "@/domain/session";

export const metadata: Metadata = { title: "Sound library" };

const GROUPS: { key: PlayableSession["category"]; label: string }[] = [
  { key: "rain", label: "Rain" },
  { key: "water", label: "Streams, rivers and lakes" },
  { key: "ocean", label: "Ocean" },
  { key: "forest", label: "Forest and birdsong" },
  { key: "night", label: "Night" },
  { key: "wind", label: "Wind" },
  { key: "fire", label: "Fire" },
  { key: "places", label: "Quiet places" },
  { key: "music", label: "Music" },
  { key: "tones", label: "Frequencies & tones" },
  { key: "noise", label: "Steady noise" },
];

export default function Library() {
  const all = wellness.map(playable);
  const groups = GROUPS.map((g) => ({ ...g, items: all.filter((s) => s.category === g.key) })).filter((g) => g.items.length);
  return (
    <>
      <h1>Sound library</h1>
      <p className="prose muted">
        Real field recordings, original and public-domain music and steady generated sounds. Every recording is credited on the <a href="/legal/credits">credits page</a>.
      </p>
      <nav aria-label="Jump to a group" className="toggle-row mt-3 library-jump">
        {groups.map((g) => (
          <a key={g.key} className="btn btn-secondary" href={`#${g.key}`}>
            {g.label} ({g.items.length})
          </a>
        ))}
      </nav>
      {groups.map((g) => (
        <section key={g.key} id={g.key} aria-labelledby={`h-${g.key}`}>
          <h2 id={`h-${g.key}`}>{g.label}</h2>
          <SessionList sessions={g.items} label={g.label} />
        </section>
      ))}
    </>
  );
}
