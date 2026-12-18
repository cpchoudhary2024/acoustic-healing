import type { Metadata } from "next";
import visuals from "../../../../audio/registry/visuals.json";
import { provenance, wellness } from "@/domain/registry";

export const metadata: Metadata = { title: "Sound credits" };

export default function Credits() {
  const used = provenance.filter((p) => wellness.some((w) => w.provenanceId === p.assetId || w.provenanceId === (p as { playlist?: string }).playlist));
  return (
    <article className="prose">
      <h1>Sound &amp; visual credits</h1>
      <p>Field recordings and archive music retain their listed licences. Original procedural scores were generated for this project without third-party samples. Recordings are encoded for streaming; third-party adaptations retain their applicable source licences.</p>
      <ul className="plain-list stack">
        {used.map((p) => (
          <li key={p.assetId}>
            <strong>{(p as { title?: string }).title ?? (p.assetId.startsWith("PV-original-") ? niceName(p.assetId.slice(12)) : p.originalFilename)}</strong>
            {(p as { composer?: string }).composer ? `, ${(p as { composer?: string }).composer}` : ""}, performed/recorded by {p.creator}.{" "}
            <a href={p.sourceUrl} rel="noreferrer">Source</a>. Licence:{" "}
            <a href={p.licenseUrl} rel="noreferrer">{p.license}</a>.
          </li>
        ))}
      </ul>
      <h2>Nature footage</h2>
      <p>Real footage is adapted for this experience, with locally optimized playback and poster frames.</p>
      <ul className="stack plain-list">{visuals.filter(v => "id" in v).map(v => <li key={v.id}><strong>{v.id?.replaceAll("-", " ")}</strong> · <a href={v.sourceUrl} rel="noreferrer">Source on Mixkit</a> · <a href={v.licenseUrl} rel="noreferrer">{v.license}</a></li>)}</ul>
      <p className="meta">Generated sounds (white, pink and brown noise, and steady cover) are created on your device by this site.</p>
    </article>
  );
}

function niceName(slug: string): string {
  const words = slug.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
