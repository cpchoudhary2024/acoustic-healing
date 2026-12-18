import type { Metadata } from "next";
import { ORIGINAL_SCORE_IDS } from "@/domain/supportiveListening";
import { findWellness, playable } from "@/domain/registry";
import { YouTubeListening } from "@/components/YouTubeListening";
import { SessionRows } from "@/components/SessionRow";

export const metadata: Metadata = { title: "Original comfort scores" };

export default function SupportiveListeningPage() {
  const sessions = ORIGINAL_SCORE_IDS.flatMap((id) => { const w = findWellness(id); return w ? [playable(w)] : []; });
  return (
    <article className="topic-page">
      <header className="topic-head">
        <p className="topic-group">Original music</p>
        <h1>A softer place to rest</h1>
        <p className="topic-lede">Eight ambient scores written for this library: warm harmony, sparse melody and slow, unhurried change. Pick whichever feels right tonight.</p>
      </header>
      <section className="topic-section" aria-labelledby="scores-h">
        <h2 id="scores-h">The scores</h2>
        <SessionRows sessions={sessions} label="Original comfort scores" />
      </section>
      <details className="disclosure topic-more">
        <summary>Longer videos from independent creators</summary>
        <YouTubeListening />
      </details>
      <details className="disclosure topic-more" id="original-compositions">
        <summary>How these scores were made</summary>
        <p className="topic-note-text">Composed in code for this project, with no third-party samples: piano-like, bowed and sustained voices in ordinary concert tuning, placed still in the stereo field. No binaural beats, rhythmic cues or &ldquo;healing frequencies&rdquo;: just music meant to be easy to rest beside.</p>
      </details>
    </article>
  );
}
