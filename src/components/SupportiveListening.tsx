import Link from "next/link";
import { supportiveCollections } from "@/domain/supportiveListening";
import { findWellness, playable } from "@/domain/registry";
import type { PlayableSession } from "@/domain/session";
import { YouTubeListeningDrawer } from "./YouTubeListening";
import { SessionRows } from "./SessionRow";

const sessionsFor = (ids: string[]): PlayableSession[] => ids.flatMap((id) => {
  const w = findWellness(id);
  return w ? [playable(w)] : [];
});

export function SupportiveListening({ slug }: { slug: string }) {
  const collection = supportiveCollections[slug];
  if (!collection) return null;
  return (
    <>
      <section className="topic-section" aria-labelledby="sounds-h">
        <h2 id="sounds-h">Sounds people use for this</h2>
        <p className="topic-note-text">{collection.soundsNote}</p>
        {collection.useNote && <p className="notice notice-safety">{collection.useNote}</p>}
        <SessionRows sessions={sessionsFor(collection.sounds)} label="Library sounds for this concern" />
      </section>
      <section className="topic-section" aria-labelledby="comfort-h">
        <h2 id="comfort-h">Listen for comfort</h2>
        <p className="topic-note-text">{collection.description}</p>
        <SessionRows sessions={sessionsFor(collection.ids)} label="Comfort listening choices" />
        <div className="topic-links">
          <YouTubeListeningDrawer />
          <Link href="/support-listening">All original scores →</Link>
        </div>
      </section>
    </>
  );
}
