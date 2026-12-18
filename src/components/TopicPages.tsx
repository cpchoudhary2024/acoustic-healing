import Link from "next/link";
import { notFound } from "next/navigation";
import type { TaxonomyEntry } from "@/domain/schemas";
import { publishedFor, wellnessFor, playable, registry } from "@/domain/registry";
import { clinicalPathways } from "@/domain/clinicalPathways";
import { researchCountFor } from "@/domain/conditionResearch";
import { conditionIntros } from "@/domain/conditionIntros";
import { SessionRows } from "./SessionRow";
import { ClinicalChecklist } from "./ClinicalChecklist";
import { SupportiveListening } from "./SupportiveListening";
import { ClinicalPathway } from "./ClinicalPathway";
import { ReviewPending } from "./ReviewPending";

export function TopicIndex({ title, intro, base, entries, flat = false, notes }: { title: string; intro: string; base: string; entries: TaxonomyEntry[]; flat?: boolean; notes?: Record<string, string> }) {
  const groups = [...new Set(entries.map((e) => e.group))];
  if (flat) return (
    <>
      <h1>{title}</h1>
      <p className="prose muted">{intro}</p>
      <ul className="grid grid-3 plain-list topic-flat">
        {entries.map((e) => (
          <li key={e.slug}>
            <Link href={`${base}/${e.slug}`} className="card card-link h-full topic-card">
              <span className="topic-group">{e.group}</span>
              <h2 className="topic-title">{e.label}</h2>
              <p className="muted m-0">{e.summary}</p>
              {notes?.[e.slug] && <span className="topic-note">{notes[e.slug]}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
  return (
    <>
      <h1>{title}</h1>
      <p className="prose muted">{intro}</p>
      {groups.map((g) => (
        <section key={g} aria-labelledby={`g-${slug(g)}`}>
          <h2 id={`g-${slug(g)}`}>{g}</h2>
          <ul className="grid grid-3 plain-list">
            {entries.filter((e) => e.group === g).map((e) => (
              <li key={e.slug}>
                <Link href={`${base}/${e.slug}`} className="card card-link h-full">
                  <h3>{e.label}</h3>
                  <p className="muted m-0">{e.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/**
 * Topic page for conditions, goals and sounds. Two columns: what you can do now
 * (listen, understand the approach) and a compact panel with evidence status, questions for a
 * clinician and the care boundary. Sections without approved content say so in one line.
 */
export function TopicPage({ entry, kind, backHref, backLabel }: { entry: TaxonomyEntry | undefined; kind: "condition" | "goal" | "sound"; backHref: string; backLabel: string }) {
  if (!entry) notFound();
  const sessions = publishedFor(entry.protocolIds);
  // Condition pages show their own curated listening (SupportiveListening) instead of the generic list.
  const wellnessSessions = kind === "condition" ? [] : wellnessFor(entry.wellnessIds).map(playable);
  const pathway = kind === "condition" ? clinicalPathways[entry.slug] : undefined;
  const studies = kind === "condition" ? researchCountFor(entry.slug, registry.evidence) : 0;
  const evidenceText = kind === "sound"
    ? "Evidence depends on the use: sleep, focus and masking noise are reviewed separately."
    : kind === "goal"
      ? "These sounds are chosen for comfort. Research summaries will appear here after review."
      : studies
        ? `${studies} ${studies === 1 ? "study is" : "studies are"} in review. Each summary will say who took part and what changed.`
        : "We're still collecting studies on this topic.";
  return (
    <article className="topic-page">
      <p className="topic-back"><Link href={backHref}>← {backLabel}</Link></p>
      <header className="topic-head">
        <p className="topic-group">{entry.group}</p>
        <h1>{entry.label}</h1>
        <p className="topic-lede">{(kind === "condition" && conditionIntros[entry.slug]) || entry.summary}</p>
        {kind === "condition" && (
          <dl className="topic-facts">
            <div><dt>Evidence</dt><dd>{studies ? `${studies} ${studies === 1 ? "study" : "studies"} in review` : "Studies being gathered"}</dd></div>
            {pathway && <div><dt>Approach</dt><dd>{pathway.modality}</dd></div>}
          </dl>
        )}
      </header>

      <div className="topic-layout">
        <div className="topic-main">
          {kind === "condition" && <SupportiveListening slug={entry.slug} />}
          {wellnessSessions.length > 0 && (
            <section className="topic-section" aria-labelledby="wl-h">
              <h2 id="wl-h">Sounds to try</h2>
                            <SessionRows sessions={wellnessSessions} label="General wellness sounds" />
            </section>
          )}
          {kind === "condition" ? <ClinicalPathway slug={entry.slug} /> : sessions.length === 0 && wellnessSessions.length === 0 && kind !== "goal" && <ReviewPending topic={entry.label.toLowerCase()} />}
        </div>

        <aside className="topic-aside" aria-label="Evidence and care">
          <section className="topic-panel" aria-labelledby="ev-h">
            <h2 id="ev-h">How strong is the evidence?</h2>
            <p className="topic-note-text">{evidenceText}</p>
          </section>
          {pathway && <ClinicalChecklist slug={entry.slug} label={entry.label} questions={pathway.questions} />}
          <section className="topic-panel topic-panel-care" aria-labelledby="not-h">
            <h2 id="not-h">Using sound well</h2>
            <p className="topic-note-text">Start quietly, and stop if anything feels uncomfortable. Sound can sit alongside your care, not replace it.</p>
            {kind !== "sound" && <>
              <h2 id="care-h" className="topic-subhead">When to talk to a professional</h2>
              <p className="topic-note-text">See a doctor about new, changing or worrying symptoms. In an emergency, call your local emergency number.</p>
            </>}
          </section>
        </aside>
      </div>
    </article>
  );
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}
