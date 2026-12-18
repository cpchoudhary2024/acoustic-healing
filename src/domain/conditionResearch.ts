/**
 * Which research records relate to which condition page. Records are matched on their condition,
 * goal, title and population fields. A count is a plain fact ("8 studies under review"), never a
 * verdict on whether sound helps: that stays with the per-record review.
 */
const PATTERNS: Record<string, RegExp> = {
  tinnitus: /tinnitus/i,
  "sound-sensitivity": /hyperacusis|sound sensitiv|misophonia/i,
  "sleep-difficulty": /sleep/i,
  "stress-anxiety": /anxi|stress/i,
  pain: /pain/i,
  "parkinson-gait": /gait|parkinson/i,
  "low-mood": /depress|mood/i,
  attention: /attention|focus|adhd/i,
  "dementia-music": /dementia|alzheimer|mci/i,
};

interface ResearchRecord { condition?: string | null; goal?: string | null; title: string; population?: string | null }

export function researchCountFor(slug: string, records: readonly ResearchRecord[]): number {
  const re = PATTERNS[slug];
  if (!re) return 0;
  return records.filter((r) => re.test([r.condition, r.goal, r.title, r.population].filter(Boolean).join(" "))).length;
}

export function researchNote(count: number): string {
  if (count === 0) return "No studies collected yet";
  return `${count} ${count === 1 ? "study" : "studies"} under review`;
}
