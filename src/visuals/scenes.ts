import type { PlayableSession } from "@/domain/session";
export type SceneKind = "forest" | "rain" | "ocean" | "stream" | "wind" | "night" | "meadow" | "aurora";
export type VisualQuality = "auto" | "ultra" | "balanced" | "battery" | "reduced";
export function sceneFor(category: PlayableSession["category"]): SceneKind | null {
  switch (category) {
    case "rain": return "rain";
    case "ocean": return "ocean";
    case "water": return "stream";
    case "forest": return "forest";
    case "wind": return "wind";
    case "night": return "night";
    case "music": return "aurora";
    default: return null;
  }
}
/** Sounds drawn as the moonlit meadow instead of their category scene. */
const MEADOW = new Set(["wl-wind-chimes", "wl-night-insects", "wl-moonlit-meadow"]);
export function sceneForSession(id: string, category: PlayableSession["category"]): SceneKind | null {
  return MEADOW.has(id) ? "meadow" : sceneFor(category);
}
export const SCENE_INDEX: Record<SceneKind, number> = { forest: 0, rain: 1, ocean: 2, stream: 3, wind: 4, night: 5, meadow: 6, aurora: 7 };
export function qualityDefaults(quality: VisualQuality, constrained: boolean) {
  const tier = quality === "auto" ? constrained ? "battery" : "balanced" : quality;
  return { fps: tier === "ultra" ? 45 : tier === "battery" ? 15 : 30, scale: tier === "ultra" ? 1 : tier === "battery" ? 0.45 : 0.7, still: tier === "reduced" };
}
