import Link from "next/link";
import { natureMedia } from "@/visuals/media";
import { durationSummary, type PlayableSession } from "@/domain/session";

/**
 * One-line sound choice: thumbnail, name, purpose and length. Only the name is the link; its
 * ::after overlay makes the whole row clickable while the link's name stays exactly the sound's name.
 */
export function SessionRows({ sessions, label }: { sessions: PlayableSession[]; label: string }) {
  return (
    <section aria-label={label}>
      <ul className={`plain-list session-rows${sessions.length > 5 ? " session-rows-wide" : ""}`}>
        {sessions.map((s) => {
          const poster = natureMedia(s.id)?.poster;
          return (
            <li key={s.id} className="session-row">
              {/* eslint-disable-next-line @next/next/no-img-element -- static poster; no image optimiser on the static host */}
              {poster ? <img src={poster} alt="" loading="lazy" width={72} height={72} /> : <span className="session-row-blank" aria-hidden="true" />}
              <span className="session-row-text">
                <Link href={`/session/${s.id}`} className="session-row-name">{s.name}</Link>
                <span className="session-row-meta">{s.purpose} · {durationSummary(s)}</span>
              </span>
              <span className="session-row-go" aria-hidden="true">Play →</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
