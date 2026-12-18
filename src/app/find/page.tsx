import type { Metadata } from "next";
import { Finder, type FinderPath } from "@/components/Finder";
import { published, taxonomy, wellness, playable } from "@/domain/registry";


export const metadata: Metadata = { title: "Find what may help" };

const PATHS: FinderPath[] = ["condition", "goal", "sound"];

export default async function FindPage({ searchParams }: { searchParams: Promise<{ path?: string }> }) {
  const { path } = await searchParams;
  const initial = PATHS.includes(path as FinderPath) ? (path as FinderPath) : null;
  return (
    <div className="prose">
      <h1>Find what may help</h1>
      <p className="muted">Two short questions. You can go back at any time. Nothing plays automatically.</p>
      <Finder
        initialPath={initial}
        entries={{ condition: taxonomy.conditions, goal: taxonomy.goals, sound: taxonomy.modalities }}
        publishedIds={published.map((p) => p.id)}
        wellness={Object.fromEntries(wellness.map((w) => [w.id, playable(w)]))}
      />
    </div>
  );
}
