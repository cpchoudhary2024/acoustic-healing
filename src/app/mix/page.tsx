import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Mixer } from "@/components/Mixer";
import { findWellness, playable, wellness } from "@/domain/registry";
import { isMixable, mixOption } from "@/domain/mixer";

export const metadata: Metadata = {
  title: "Make your own mix",
  description: "Layer real rain, water, fire, forest and original music, set each level, and keep the mixes you love.",
};

const TEMPLATE_ID = "wl-fireside-rain";

export default function MixPage() {
  const template = findWellness(TEMPLATE_ID);
  if (!template) notFound();
  const options = wellness.flatMap((w) => {
    const s = playable(w);
    return isMixable(s) && w.provenanceId ? [mixOption(s, w.provenanceId)] : [];
  });
  return (
    <div className="stack">
      <header className="mix-head">
        <h1 className="mb-0">Make your own mix</h1>
        <p className="lede muted">
          Choose up to four sounds, set each level, and save the blend you fall asleep to. Mixes stay on this device; a link shares one with anyone.
        </p>
      </header>
      <Suspense fallback={<p className="meta">Loading the mixer…</p>}>
        <Mixer options={options} template={playable(template)} />
      </Suspense>
    </div>
  );
}
