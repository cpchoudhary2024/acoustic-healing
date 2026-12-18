import type { Metadata } from "next";
import { TopicIndex } from "@/components/TopicPages";
import { taxonomy } from "@/domain/registry";
export const metadata: Metadata = { title: "Explore sounds" };
export default function Page() {
  return <TopicIndex title="Explore sounds" intro="What each type of sound is, and what research does and does not show for each use." base="/sounds" entries={taxonomy.modalities} />;
}
