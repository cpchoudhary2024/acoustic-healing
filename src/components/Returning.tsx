"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocalStore } from "@/storage/useLocalStore";
import { continueCandidate, preferredSession, type Favorite, type HistoryEntry } from "@/storage/localStore";
import { natureMedia } from "@/visuals/media";
import { usePreferences } from "./PreferencesProvider";

interface Tile {
  eyebrow?: string;
  label: string;
  hint: string;
  href: string;
  poster?: string;
}

/** The single most useful way back in, built from data stored on this device only. */
export function returningTile(names: Record<string, string>, history: HistoryEntry[], favorites: Favorite[]): Tile | null {
  const pick = (hint: string, id: string | undefined | null, extra = ""): Tile | null =>
    id && names[id] ? { eyebrow: "Welcome back", label: names[id]!, hint, href: `/session/${id}${extra}`, poster: natureMedia(id)?.poster } : null;
  const cont = continueCandidate(history);
  return (
    (cont && pick("Pick up again", cont.sessionId, cont.plannedSec ? `?min=${Math.round(cont.plannedSec / 60)}` : "")) ||
    pick("Your usual", preferredSession(history)) ||
    pick("Saved", favorites[0]?.sessionId) ||
    pick("Recently played", history[0]?.sessionId)
  );
}

/**
 * Last tile of the mood grid: a way back for returning listeners, otherwise the optional
 * set-up, otherwise the mixer. Rendered only once local data has loaded, so it never flickers.
 */
export function ReturningTile({ names }: { names: Record<string, string> }) {
  const { store, ready } = useLocalStore();
  const { prefs } = usePreferences();
  const [data, setData] = useState<{ history: HistoryEntry[]; favorites: Favorite[] } | null>(null);

  useEffect(() => {
    if (!store) return;
    Promise.all([store.history(50), store.favorites()])
      .then(([history, favorites]) => setData({ history, favorites }))
      .catch((e: unknown) => console.warn("Listening history could not be read.", e));
  }, [store]);

  if (!ready || (store && !data)) return null;
  const tile: Tile =
    (data && returningTile(names, data.history, data.favorites)) ||
    (!prefs.onboardingDone
      ? { label: "Set up your listening", hint: "Optional · under a minute", href: "/welcome" }
      : { label: "Make your own mix", hint: "Layer up to four sounds", href: "/mix" });

  return (
    <li>
      <Link className="mood-tile mood-tile-personal" href={tile.href}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local poster, no optimizer network dependency */}
        {tile.poster && <img className="mood-tile-img" src={tile.poster} alt="" loading="lazy" decoding="async" />}
        {tile.eyebrow && <span className="mood-eyebrow">{tile.eyebrow}</span>}
        <span className="mood-label">{tile.label}</span>
        <span className="mood-hint">{tile.hint}</span>
      </Link>
    </li>
  );
}
