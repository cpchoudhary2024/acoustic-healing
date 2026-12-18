/**
 * Build-your-own mixes: any published single-recording sound can be layered with others.
 * Playlists, procedural noise and tones stay out: tones are binaural and change meaning
 * when blended, and playlists change tracks under the mix.
 */
import type { RecordingSpec } from "@/audio/source";
import type { PlayableSession } from "./session";

export const MAX_LAYERS = 4;
export const DEFAULT_LAYER_GAIN = 0.6;
const MIXABLE_CATEGORIES = new Set(["rain", "water", "ocean", "forest", "wind", "night", "fire", "music"]);

export interface MixLayerOption {
  id: string;
  label: string;
  category: string;
  source: RecordingSpec;
  provenanceId: string;
  credit?: NonNullable<PlayableSession["credit"]>;
}

export interface MixLayer {
  id: string;
  gain: number;
}

export interface SavedMix {
  name: string;
  layers: MixLayer[];
  savedAt: number;
}

export function isMixable(s: Pick<PlayableSession, "category" | "source">): boolean {
  return s.source.kind === "recording" && !s.source.tracks?.length && MIXABLE_CATEGORIES.has(s.category);
}

export function mixOption(s: PlayableSession, provenanceId: string): MixLayerOption {
  if (s.source.kind !== "recording") throw new Error(`${s.id} is not a single recording`);
  return { id: s.id, label: s.name, category: s.category, source: s.source, provenanceId, ...(s.credit ? { credit: s.credit } : {}) };
}

const clampGain = (g: number) => Math.round(Math.min(1, Math.max(0, g)) * 100) / 100;

/** Compact, readable share string: "wl-rain-roof:0.6,wl-fireplace:0.4". Unknown ids and extras are dropped. */
export function encodeMix(layers: MixLayer[]): string {
  return layers.slice(0, MAX_LAYERS).map((l) => `${l.id}:${clampGain(l.gain)}`).join(",");
}

export function decodeMix(value: string | null | undefined, known: ReadonlySet<string>): MixLayer[] {
  if (!value) return [];
  const seen = new Set<string>();
  const out: MixLayer[] = [];
  for (const part of value.split(",")) {
    const [id = "", raw] = part.split(":");
    const gain = Number(raw);
    if (!known.has(id) || seen.has(id) || !Number.isFinite(gain)) continue;
    seen.add(id);
    out.push({ id, gain: clampGain(gain) });
    if (out.length === MAX_LAYERS) break;
  }
  return out;
}

export function mixName(layers: MixLayer[], options: ReadonlyMap<string, MixLayerOption>): string {
  const names = layers.map((l) => options.get(l.id)?.label).filter(Boolean);
  return names.length ? names.join(" + ") : "Your mix";
}

/** A playable blend built on a template session, so durations, fades and limits match the library. */
export function mixSession(template: PlayableSession, layers: MixLayer[], options: ReadonlyMap<string, MixLayerOption>): PlayableSession {
  const chosen = layers.flatMap((l) => {
    const o = options.get(l.id);
    return o ? [{ layer: l, option: o }] : [];
  });
  return {
    ...template,
    id: `mix:${encodeMix(layers)}`,
    name: mixName(layers, options),
    description: "Your own blend of real recordings and original music.",
    originLabel: "Your mix of library recordings",
    bright: false,
    levelDb: chosen.length > 1 ? -3 : 0,
    source: {
      kind: "blend",
      layers: chosen.map(({ layer, option }) => ({ id: option.id, label: option.label, source: option.source, gain: layer.gain, provenanceId: option.provenanceId })),
    },
    credits: chosen.flatMap(({ option }) => (option.credit ? [option.credit] : [])),
    credit: undefined,
  };
}

const STORAGE_KEY = "ah-saved-mixes";

export const SAVED_MIXES_KEY = STORAGE_KEY;

/** Parses the stored value; anything malformed is skipped rather than breaking the page. */
export function parseSavedMixes(raw: string | null | undefined, known: ReadonlySet<string>): SavedMix[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((m: unknown) => {
      if (typeof m !== "object" || m === null) return [];
      const r = m as Record<string, unknown>;
      if (typeof r.name !== "string" || typeof r.mix !== "string") return [];
      const layers = decodeMix(r.mix, known);
      return layers.length ? [{ name: r.name.slice(0, 60), layers, savedAt: Number(r.savedAt) || 0 }] : [];
    });
  } catch (e) {
    console.warn("Saved mixes could not be read and were ignored.", e);
    return [];
  }
}

export function writeSavedMixes(storage: Pick<Storage, "setItem"> | undefined, mixes: SavedMix[]): void {
  storage?.setItem(STORAGE_KEY, JSON.stringify(mixes.slice(0, 30).map((m) => ({ name: m.name, mix: encodeMix(m.layers), savedAt: m.savedAt }))));
}
