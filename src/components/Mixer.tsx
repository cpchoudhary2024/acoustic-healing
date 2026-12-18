"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Player } from "./Player";
import type { PlayableSession } from "@/domain/session";
import {
  DEFAULT_LAYER_GAIN, MAX_LAYERS, decodeMix, encodeMix, mixName, mixSession,
  parseSavedMixes, writeSavedMixes, SAVED_MIXES_KEY, type MixLayer, type MixLayerOption, type SavedMix,
} from "@/domain/mixer";

const GROUPS: { key: string; label: string }[] = [
  { key: "rain", label: "Rain" },
  { key: "water", label: "Water" },
  { key: "ocean", label: "Ocean" },
  { key: "forest", label: "Forest" },
  { key: "wind", label: "Wind" },
  { key: "night", label: "Night" },
  { key: "fire", label: "Fire" },
  { key: "music", label: "Original music" },
];

const STARTER: MixLayer[] = [
  { id: "wl-rain-roof", gain: 0.55 },
  { id: "wl-fireplace", gain: 0.4 },
];

const SAVED_EVENT = "ah-saved-mixes-change";
const subscribeSaved = (notify: () => void) => {
  window.addEventListener(SAVED_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(SAVED_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
};
const savedSnapshot = () => safeStorage()?.getItem(SAVED_MIXES_KEY) ?? "";
const noSavedOnServer = () => "";

function safeStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined; // Storage blocked (private mode or settings): mixes simply aren't kept.
  }
}

export function Mixer({ options, template }: { options: MixLayerOption[]; template: PlayableSession }) {
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const known = useMemo(() => new Set(byId.keys()), [byId]);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [layers, setLayers] = useState<MixLayer[]>(() => {
    const fromLink = decodeMix(params.get("m"), known);
    return fromLink.length ? fromLink : STARTER.filter((l) => known.has(l.id));
  });
  const savedRaw = useSyncExternalStore(subscribeSaved, savedSnapshot, noSavedOnServer);
  const saved = useMemo(() => parseSavedMixes(savedRaw, known), [savedRaw, known]);
  const [status, setStatus] = useState("");

  const encoded = encodeMix(layers);
  useEffect(() => {
    router.replace(encoded ? `${pathname}?m=${encodeURIComponent(encoded)}` : pathname, { scroll: false });
  }, [encoded, pathname, router]);

  // The player restarts only when the set of sounds changes; level changes apply live.
  const idsKey = layers.map((l) => l.id).join(",");
  const session = useMemo(() => mixSession(template, layers, byId),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- gains flow through layerGains
    [template, idsKey, byId]);
  const gains = useMemo(() => layers.map((l) => l.gain), [layers]);

  const full = layers.length >= MAX_LAYERS;
  const toggle = (id: string) => {
    setStatus("");
    setLayers((prev) => prev.some((l) => l.id === id) ? prev.filter((l) => l.id !== id)
      : prev.length >= MAX_LAYERS ? prev : [...prev, { id, gain: DEFAULT_LAYER_GAIN }]);
  };
  const setGain = (id: string, gain: number) => setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, gain } : l)));

  const persist = (next: SavedMix[]): boolean => {
    try {
      writeSavedMixes(safeStorage(), next);
    } catch (e) {
      setStatus("This browser isn't keeping saved mixes. Use Share link to keep this one.");
      console.warn("Saving mixes failed.", e);
      return false;
    }
    window.dispatchEvent(new Event(SAVED_EVENT));
    return true;
  };
  const save = () => {
    const name = mixName(layers, byId);
    if (persist([{ name, layers, savedAt: Date.now() }, ...saved.filter((m) => encodeMix(m.layers) !== encoded)])) setStatus(`Saved “${name}”.`);
  };
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: mixName(layers, byId), url });
      else {
        await navigator.clipboard.writeText(url);
        setStatus("Link copied.");
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setStatus(`Copy this link to share: ${url}`);
    }
  };

  return (
    <div className="mixer">
      <section className="mixer-pick" aria-labelledby="mix-pick-h">
        <h2 id="mix-pick-h" className="h3">Sounds <span className="meta">({layers.length} of {MAX_LAYERS})</span></h2>
        {GROUPS.map((g) => {
          const items = options.filter((o) => o.category === g.key);
          if (!items.length) return null;
          return (
            <fieldset key={g.key} className="mixer-group">
              <legend className="meta">{g.label}</legend>
              <div className="toggle-row">
                {items.map((o) => {
                  const on = layers.some((l) => l.id === o.id);
                  return (
                    <button key={o.id} type="button" className="chip" aria-pressed={on} disabled={!on && full} onClick={() => toggle(o.id)}>
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </section>

      <section className="mixer-main stack" aria-labelledby="mix-levels-h">
        <h2 id="mix-levels-h" className="h3">Levels</h2>
        {layers.length === 0 ? (
          <p className="muted">Pick a sound to begin. Rain and fire, or a stream with soft music, are good places to start.</p>
        ) : (
          <ul className="mixer-levels" role="list">
            {layers.map((l) => (
              <li key={l.id}>
                <label>
                  <span>{byId.get(l.id)?.label}</span>
                  <input type="range" min={0} max={1} step={0.05} value={l.gain} onChange={(e) => setGain(l.id, Number(e.target.value))} />
                </label>
                <button type="button" className="link-button" onClick={() => toggle(l.id)}>Remove<span className="visually-hidden"> {byId.get(l.id)?.label}</span></button>
              </li>
            ))}
          </ul>
        )}
        {layers.length > 0 && (
          <div className="toggle-row">
            <button type="button" className="btn btn-secondary" onClick={save}>Save mix</button>
            <button type="button" className="btn btn-secondary" onClick={share}>Share link</button>
          </div>
        )}
        <p role="status" className="meta m-0">{status}</p>
        {layers.length > 0 && <Player key={idsKey} session={session} layerGains={gains} record={false} />}

        {saved.length > 0 && (
          <section aria-labelledby="mix-saved-h">
            <h2 id="mix-saved-h" className="h3">Your mixes</h2>
            <ul className="mixer-saved" role="list">
              {saved.map((m) => {
                const key = encodeMix(m.layers);
                return (
                  <li key={key}>
                    <button type="button" className="link-button" aria-current={key === encoded || undefined} onClick={() => { setLayers(m.layers); setStatus(`Loaded “${m.name}”.`); }}>{m.name}</button>
                    <button type="button" className="link-button meta" onClick={() => persist(saved.filter((x) => encodeMix(x.layers) !== key))}>Delete<span className="visually-hidden"> {m.name}</span></button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </section>
    </div>
  );
}
