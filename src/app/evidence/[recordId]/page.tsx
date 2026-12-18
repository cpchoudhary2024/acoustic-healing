import { notFound } from "next/navigation";
import { registry } from "@/domain/registry";
import { EvidenceBadge } from "@/components/EvidenceBadge";

type P = { params: Promise<{ recordId: string }> };

export default async function EvidenceRecordPage({ params }: P) {
  const { recordId } = await params;
  const e = registry.evidence.find((r) => r.id === recordId && r.reviewStatus === "approved");
  if (!e) notFound();
  return (
    <article className="prose stack">
      <h1>{e.title}</h1>
      <EvidenceBadge status={e.evidenceTier} />
      <dl>
        <dt>Population</dt><dd>{e.population}</dd>
        <dt>Intervention</dt><dd>{e.intervention}</dd>
        <dt>Compared with</dt><dd>{e.comparator ?? "Not reported"}</dd>
        <dt>Study design</dt><dd>{e.design}</dd>
        <dt>Last reviewed</dt><dd>{e.lastReviewed}</dd>
      </dl>
      {e.limitations?.length ? (<><h2>Limitations</h2><ul>{e.limitations.map((l) => <li key={l}>{l}</li>)}</ul></>) : null}
      <h2>Sources</h2>
      <ul>{e.sources.map((s) => <li key={s.url}><a href={s.url} rel="noreferrer">{s.citation}</a></li>)}</ul>
    </article>
  );
}
