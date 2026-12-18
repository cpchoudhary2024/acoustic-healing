import type { Metadata } from "next";
import Link from "next/link";
import { engineeringSignals } from "@/domain/registry";

export const metadata: Metadata = { title: "Audio engine lab", robots: { index: false, follow: false } };

export default function LabIndex() {
  return (
    <div className="prose stack">
      <h1>Audio engine lab</h1>
      <div className="notice notice-review">
        <p className="m-0">
          <strong>Engineering test signals, not therapeutic sessions.</strong> These pages test playback quality: fades, timing, interruptions and level safety. They make no health claim and are not linked from the public navigation.
        </p>
      </div>
      <ul className="option-list">
        {engineeringSignals.map((s) => (
          <li key={s.id}>
            <Link className="card card-link" href={`/lab/${s.id}`}>
              <h2 className="card-title">{s.label}</h2>
              <span className="muted">{s.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
