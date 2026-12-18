import type { Metadata } from "next";
import { EvidenceBadge } from "@/components/EvidenceBadge";
export const metadata: Metadata = { title: "How we grade evidence" };

export default function Methodology() {
  return (
    <article className="prose stack">
      <h1>How we grade evidence</h1>
      <p>We grade one exact question at a time: which people, which sound, compared with what, for which outcome, and for how long. Evidence for one use does not carry over to another.</p>
      <h2>Evidence labels</h2>
      <ul className="plain-list stack">
        <li><EvidenceBadge status="strong" /></li>
        <li><EvidenceBadge status="moderate" /></li>
        <li><EvidenceBadge status="emerging" /></li>
        <li><EvidenceBadge status="experimental" /></li>
        <li><EvidenceBadge status="wellness" /></li>
        <li><EvidenceBadge status="evidence-against" /></li>
      </ul>
      <p>We never use star ratings or percentages like &ldquo;95% effective&rdquo;.</p>
      <h2>Three kinds of content, kept apart</h2>
      <ul>
        <li><strong>Evidence-aligned support:</strong> credible human research for a specific group and outcome.</li>
        <li><strong>Experimental:</strong> studied, but results are small, early or inconsistent.</li>
        <li><strong>General wellness:</strong> relaxation or enjoyment, with no health claim.</li>
      </ul>
      <h2>Before anything is published</h2>
      <p>Each summary is checked against the full study, including studies that found no effect, and given a date for its next review. Nothing is published from memory or marketing material.</p>
    </article>
  );
}
