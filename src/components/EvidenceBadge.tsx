import type { EvidenceTier } from "@/domain/schemas";
import { tierBadge } from "@/domain/publication";

type Status = EvidenceTier | "wellness" | "experimental" | "not-reviewed";

const extra: Record<"wellness" | "experimental" | "not-reviewed", { label: string; meaning: string }> = {
  wellness: { label: "For relaxation", meaning: "Made for rest and relaxation. It is not a medical treatment." },
  experimental: { label: "Experimental", meaning: "Being researched. Benefit is not established." },
  "not-reviewed": { label: "Evidence review not complete", meaning: "Nothing has been published for this topic yet." },
};

/** Textual badge plus an expandable plain-language meaning. */
export function EvidenceBadge({ status }: { status: Status }) {
  const info = status in tierBadge ? tierBadge[status as EvidenceTier] : extra[status as keyof typeof extra];
  return (
    <details className="evidence-badge">
      <summary>
        <span className="badge" data-tier={status}>{info.label}</span>
        <span className="badge-info" aria-hidden="true">i</span>
        <span className="visually-hidden">. About this label</span>
      </summary>
      <p className="muted evidence-meaning">{info.meaning}</p>
    </details>
  );
}
