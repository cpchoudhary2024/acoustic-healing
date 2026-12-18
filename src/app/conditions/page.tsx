import type { Metadata } from "next";
import Link from "next/link";
import { TopicIndex } from "@/components/TopicPages";
import { registry, taxonomy } from "@/domain/registry";
import { researchCountFor, researchNote } from "@/domain/conditionResearch";
export const metadata: Metadata = { title: "Conditions and symptoms" };
export default function Page() {
  const notes = Object.fromEntries(taxonomy.conditions.map((c) => [c.slug, researchNote(researchCountFor(c.slug, registry.evidence))]));
  return <div className="stack">
    <TopicIndex flat notes={notes} title="Conditions and symptoms" intro="What research says about sound for each concern, and questions worth asking your doctor." base="/conditions" entries={taxonomy.conditions} />
    <p className="prose meta"><Link href="/about/methodology">How we review research</Link> · <Link href="/about/what-we-dont-know">What we don&rsquo;t know yet</Link></p>
  </div>;
}
