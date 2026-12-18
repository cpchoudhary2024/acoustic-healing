import { clinicalPathways } from "@/domain/clinicalPathways";

/** How professionals use sound for this condition, in two sentences. */
export function ClinicalPathway({ slug }: { slug: string }) {
  const pathway = clinicalPathways[slug];
  if (!pathway) return null;
  return (
    <section className="topic-section" aria-labelledby="pathway-h">
      <h2 id="pathway-h">How sound is used in care</h2>
      <p className="topic-note-text">{pathway.boundary}</p>
    </section>
  );
}
