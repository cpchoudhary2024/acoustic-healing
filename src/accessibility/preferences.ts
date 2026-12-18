/**
 * Local-only display/sensory preferences. Never sent anywhere.
 * Versioned storage key with migration.
 */
export interface Preferences {
  theme: "system" | "light" | "dark";
  rest: boolean;
  lowStimulation: boolean;
  reduceMotion: "system" | "on";
  textScale: 100 | 115 | 130;
  defaultVolume: number;
  /** Optional onboarding answers. Used only to adjust defaults; never a diagnosis. */
  listeningSetup: "headphones" | "speakers" | "hearing-device" | "unsure" | null;
  soundSensitive: boolean | null;
  onboardingDone: boolean;
}

export const PREFS_KEY = "ah.prefs.v1";
export const defaultPreferences: Preferences = {
  theme: "dark",
  rest: false,
  lowStimulation: false,
  reduceMotion: "system",
  textScale: 100,
  defaultVolume: 40,
  listeningSetup: null,
  soundSensitive: null,
  onboardingDone: false,
};

/** Quieter start for people who say everyday sounds can feel too loud. */
export const SENSITIVE_DEFAULT_VOLUME = 30;

const TEXT_SCALES = [100, 115, 130] as const;

export function sanitize(raw: unknown): Preferences {
  const p = { ...defaultPreferences };
  if (!raw || typeof raw !== "object") return p;
  const r = raw as Record<string, unknown>;
  if (r.theme === "light" || r.theme === "dark" || r.theme === "system") p.theme = r.theme;
  if (typeof r.rest === "boolean") p.rest = r.rest;
  if (typeof r.lowStimulation === "boolean") p.lowStimulation = r.lowStimulation;
  if (r.reduceMotion === "on" || r.reduceMotion === "system") p.reduceMotion = r.reduceMotion;
  if (TEXT_SCALES.includes(r.textScale as 100)) p.textScale = r.textScale as Preferences["textScale"];
  if (typeof r.defaultVolume === "number" && Number.isFinite(r.defaultVolume)) {
    // Stored default can never exceed the conservative initial level ("start low").
    p.defaultVolume = Math.min(defaultPreferences.defaultVolume, Math.max(0, Math.round(r.defaultVolume)));
  }
  if (["headphones", "speakers", "hearing-device", "unsure"].includes(r.listeningSetup as string)) p.listeningSetup = r.listeningSetup as Preferences["listeningSetup"];
  if (typeof r.soundSensitive === "boolean") p.soundSensitive = r.soundSensitive;
  if (typeof r.onboardingDone === "boolean") p.onboardingDone = r.onboardingDone;
  if (p.soundSensitive) p.defaultVolume = Math.min(p.defaultVolume, SENSITIVE_DEFAULT_VOLUME);
  return p;
}

export function loadPreferences(storage: Pick<Storage, "getItem"> | undefined): Preferences {
  try {
    const raw = storage?.getItem(PREFS_KEY);
    return sanitize(raw ? JSON.parse(raw) : null);
  } catch (err) {
    console.warn("[prefs] could not read preferences; using defaults", err instanceof Error ? err.name : "unknown");
    return { ...defaultPreferences };
  }
}

export function savePreferences(storage: Pick<Storage, "setItem"> | undefined, p: Preferences): boolean {
  try {
    storage?.setItem(PREFS_KEY, JSON.stringify(p));
    return true;
  } catch (err) {
    console.warn("[prefs] could not save preferences", err instanceof Error ? err.name : "unknown");
    return false;
  }
}

export function applyToDocument(root: HTMLElement, p: Preferences) {
  root.dataset.theme = p.theme;
  root.dataset.rest = String(p.rest);
  root.dataset.lowStim = String(p.lowStimulation);
  root.dataset.reduceMotion = p.reduceMotion;
  root.style.setProperty("--text-scale", String(p.textScale / 100));
}

/** Inline, pre-paint script so preferences apply before first render (no flash). Kept tiny and dependency-free. */
export const bootScript = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(PREFS_KEY)})||"{}");var r=document.documentElement;if(p.theme==="light"||p.theme==="dark")r.dataset.theme=p.theme;else r.dataset.theme=p.theme==="system"?"system":"dark";r.dataset.rest=String(p.rest===true);r.dataset.lowStim=String(p.lowStimulation===true);r.dataset.reduceMotion=p.reduceMotion==="on"?"on":"system";if([115,130].indexOf(p.textScale)>-1)r.style.setProperty("--text-scale",String(p.textScale/100));}catch(e){}})();`;
