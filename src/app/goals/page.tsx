import type { Metadata } from "next";
import { TopicIndex } from "@/components/TopicPages";
import { taxonomy } from "@/domain/registry";
export const metadata: Metadata = { title: "Goals" };
export default function Page() {
  return <TopicIndex title="What would you like to do?" intro="Start from what you need right now." base="/goals" entries={taxonomy.goals} />;
}
