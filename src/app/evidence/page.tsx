import type { Metadata } from "next";
import Link from "next/link";
import { registry } from "@/domain/registry";
import { EvidenceBadge } from "@/components/EvidenceBadge";

export const metadata: Metadata = { title: "Evidence library" };

export default function EvidenceIndex() {
  const approved = registry.evidence.filter((e) => e.reviewStatus === "approved");
  return (
    <div className="prose stack">
      <h1>Evidence library</h1>
      <p>Each summary answers one question: who took part, which sound they heard, what it was compared with, and what changed.</p>
      {approved.length === 0 ? (
        <div className="notice notice-review">
          <h2>{registry.evidence.length} studies in review</h2>
          <p>Summaries appear here, with their sources, as each review is finished.</p>
          <p><Link href="/conditions">Explore conditions and care questions</Link> · <Link href="/about/methodology">How we review evidence</Link>.</p>
        </div>
      ) : (
        <ul className="option-list">
          {approved.map((e) => (
            <li key={e.id} className="card">
              <h2 className="card-title"><Link href={`/evidence/${e.id}`}>{e.title}</Link></h2>
              <EvidenceBadge status={e.evidenceTier} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
