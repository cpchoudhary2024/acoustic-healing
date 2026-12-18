import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Player } from "@/components/Player";
export const metadata: Metadata = { title: "Environment synchronization prototype", robots: { index: false, follow: false } };
export default async function EnvironmentPrototype({ params }: { params: Promise<{ preset: string }> }) {
  const { preset } = await params;
  if (preset !== "rain" && preset !== "surf") notFound();
  return <div className="stack">
    <h1>{preset === "rain" ? "Rain" : "Surf"} synchronization prototype</h1>
    <p>Rendered scene with synthesized audio for checking shared environmental events. Field recordings remain the main listening experience.</p>
    <Player record={false} session={{
      id: `prototype-${preset}`, name: preset === "rain" ? "Rain prototype" : "Surf prototype", lane: "engineering",
      purpose: "Environment synchronization test", description: "A procedural audio and visual prototype sharing physical scene state.",
      originLabel: "Synthesized on your device", deliveryLabel: "Headphones or speakers", durationsMin: [5,10,15], defaultDurationMin: 5,
      continuousAllowed: false, fadeInSec: 4, fadeOutSec: 6, source: { kind: "soundscape", preset }, bright: false,
      levelDb: 0, category: preset === "rain" ? "rain" : "ocean",
    }} />
  </div>;
}
