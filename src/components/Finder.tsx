"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { TaxonomyEntry } from "@/domain/schemas";
import { EvidenceBadge } from "./EvidenceBadge";
import { SessionList } from "./SessionCard";
import type { PlayableSession } from "@/domain/session";

export type FinderPath = "condition" | "goal" | "sound";

const PATH_META: Record<FinderPath, { question: string; base: string; label: string }> = {
  condition: { question: "Which condition or symptom?", base: "/conditions", label: "A condition or symptom" },
  goal: { question: "What would you like right now?", base: "/goals", label: "What you want right now" },
  sound: { question: "Which type of sound?", base: "/sounds", label: "A type of sound" },
};

interface Props {
  initialPath: FinderPath | null;
  entries: Record<FinderPath, TaxonomyEntry[]>;
  /** Protocol IDs that are published; anything else is not shown. */
  publishedIds: string[];
  /** Wellness sessions by id, already ordered for comfort. */
  wellness: Record<string, PlayableSession>;
}

export function Finder({ initialPath, entries, publishedIds, wellness }: Props) {
  const [path, setPath] = useState<FinderPath | null>(initialPath);
  const [entry, setEntry] = useState<TaxonomyEntry | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // Move focus to the new step's heading so screen-reader and keyboard users keep their place.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [path, entry]);

  if (!path) {
    return (
      <section aria-labelledby="step-h">
        <h2 id="step-h" ref={headingRef} tabIndex={-1}>Where would you like to start?</h2>
        <ul className="option-list">
          {(Object.keys(PATH_META) as FinderPath[]).map((p) => (
            <li key={p}>
              <button type="button" className="btn btn-secondary" onClick={() => setPath(p)}>{PATH_META[p].label}</button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (!entry) {
    return (
      <section aria-labelledby="step-h">
        <p className="muted">Step 2 of 2</p>
        <h2 id="step-h" ref={headingRef} tabIndex={-1}>{PATH_META[path].question}</h2>
        <ul className="option-list">
          {entries[path].map((e) => (
            <li key={e.slug}>
              <button type="button" className="btn btn-secondary" onClick={() => setEntry(e)}>{e.label}</button>
            </li>
          ))}
        </ul>
        <p className="mt-5">
          <button type="button" className="btn btn-quiet" onClick={() => setPath(null)}>Back</button>
        </p>
      </section>
    );
  }

  const results = entry.protocolIds.filter((id) => publishedIds.includes(id));
  const wl = path === "condition" ? [] : entry.wellnessIds.map((id) => wellness[id]).filter((w): w is PlayableSession => Boolean(w));
  return (
    <section aria-labelledby="step-h" className="stack">
      <h2 id="step-h" ref={headingRef} tabIndex={-1}>{entry.label}</h2>
      {wl.length > 0 && (
        <>
          <p>Good fits for this:</p>
          <SessionList sessions={wl} label={`Sounds for ${entry.label}`} />
        </>
      )}
      {results.length === 0 && wl.length === 0 ? (
        <>
          <EvidenceBadge status="not-reviewed" />
          <p className="prose">
            No sessions are published for this yet. We only publish a session once reviewers have approved the research behind it. Until then, we won&apos;t suggest a sound for this.
          </p>
          <p>
            <Link href={`${PATH_META[path].base}/${entry.slug}`}>Read about {entry.label.toLowerCase()} and our review status</Link>
          </p>
        </>
      ) : null}
      <p>
        <button type="button" className="btn btn-quiet" onClick={() => setEntry(null)}>Choose something else</button>
      </p>
    </section>
  );
}
