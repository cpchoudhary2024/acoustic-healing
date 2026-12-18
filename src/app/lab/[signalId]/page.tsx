import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Player } from "@/components/Player";
import { findSignal } from "@/domain/registry";

type P = { params: Promise<{ signalId: string }> };
export const metadata: Metadata = { title: "Engineering test signal", robots: { index: false, follow: false } };

export default async function LabSignal({ params }: P) {
  const signal = findSignal((await params).signalId);
  if (!signal) notFound();
  return (
    <div className="stack">
      <p className="session-back"><Link href="/lab">← Audio engine lab</Link></p>
      <h1>{signal.label}</h1>
      <p className="badge" data-tier="not-reviewed">Engineering test: no health claim</p>
      <Player
        record={false}
        session={{
          id: signal.id,
          name: signal.label,
          purpose: "Engine quality test",
          description: signal.description,
          lane: "engineering",
          originLabel: "Generated live on your device",
          deliveryLabel: "Headphones or speakers",
          durationsMin: signal.testDurationsMin,
          defaultDurationMin: signal.testDurationsMin[0] ?? 5,
          continuousAllowed: false,
          fadeInSec: signal.fadeInSeconds,
          fadeOutSec: signal.fadeOutSeconds,
          source: { kind: "noise", color: signal.generator.color },
          bright: signal.generator.color === "white",
          levelDb: 0,
          category: "noise",
        }}
        preflightExtra={<p>{signal.description}</p>}
      />
    </div>
  );
}
