import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Player } from "@/components/Player";
import { trackTitle } from "@/domain/trackTitles";
import { QUICK_CALM_ID, findWellness, published, playable } from "@/domain/registry";


type P = { params: Promise<{ protocolId: string }>; searchParams: Promise<{ min?: string; quick?: string; breath?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const w = findWellness((await params).protocolId);
  return { title: w ? w.name : "Session" };
}

/**
 * Canonical session route. Resolves only:
 *  - published general-wellness environments (no health claim), or
 *  - protocols that pass the publication guard (none are published yet).
 * Anything else, including drafts, returns 404.
 */
export default async function SessionPage({ params, searchParams }: P) {
  const { protocolId } = await params;
  const { min, quick, breath } = await searchParams;
  const w = findWellness(protocolId);
  if (!w) {
    const protocol = published.find((p) => p.id === protocolId);
    if (!protocol) notFound();
    // Protocol playback ships together with the first approved protocol record.
    notFound();
  }
  const s = playable(w);
  const isQuick = quick === "1" && w.id === QUICK_CALM_ID;
  return (
    <div className="stack">
      <p className="session-back"><Link href="/">← Home</Link></p>
      <header className="session-shell">
        <p className="session-eyebrow m-0">{isQuick ? "Quick calm" : "Listen"}</p>
        <div className="session-title-row">
          <h1 className="m-0">{s.name}</h1>
          {s.credit && (
            <details className="credit-info">
              <summary aria-label="Credits"><span aria-hidden="true">i</span></summary>
              <p className="meta m-0">
                <a href={s.credit.sourceUrl} rel="noreferrer">{s.credit.text}</a> · <a href={s.credit.licenseUrl} rel="noreferrer">{s.credit.license}</a> · <Link href="/legal/credits">All credits</Link>
              </p>
            </details>
          )}
        </div>
        <p className="session-lede m-0">{s.description}</p>
      </header>
      <Player session={s} trackTitles={s.source.kind === "recording" ? ((s.source as { tracks?: { src: string }[] }).tracks ?? []).map((t) => trackTitle(t.src)) : []} initialDurationMin={min ? Number(min) : undefined} initialBreath={breath === "1"} />
      <p className="session-shell meta session-back">
        For relaxation. <Link href="/about/methodology">How we choose our sounds</Link>.
      </p>
    </div>
  );
}
