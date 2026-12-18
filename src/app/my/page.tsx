import type { Metadata } from "next";
import { LocalData } from "@/components/LocalData";
import { wellness } from "@/domain/registry";
export const metadata: Metadata = { title: "Saved" };
export default function My() {
  return (
    <div className="stack">
      <header className="prose">
                <h1>Saved</h1>
        <p>Your saved sounds and recent sessions. Kept in this browser only, so there&apos;s no account to make.</p>
      </header>
      <LocalData names={Object.fromEntries(wellness.map((w) => [w.id, w.name]))} />
    </div>
  );
}
