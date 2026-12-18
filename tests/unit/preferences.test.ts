import { describe, expect, it } from "vitest";
import { PREFS_KEY, applyToDocument, defaultPreferences, loadPreferences, sanitize } from "@/accessibility/preferences";

describe("preferences", () => {
  it("falls back to defaults on garbage", () => {
    expect(sanitize("x")).toEqual(defaultPreferences);
    expect(sanitize({ theme: "neon", textScale: 999 })).toEqual(defaultPreferences);
  });
  it("never lets a stored default volume exceed the conservative start level", () => {
    expect(sanitize({ defaultVolume: 100 }).defaultVolume).toBe(defaultPreferences.defaultVolume);
    expect(sanitize({ defaultVolume: 10 }).defaultVolume).toBe(10);
  });
  it("survives unavailable storage", () => {
    const throwing = { getItem: () => { throw new Error("SecurityError"); } };
    expect(loadPreferences(throwing)).toEqual(defaultPreferences);
  });
  it("round-trips valid values", () => {
    const store = { getItem: (k: string) => (k === PREFS_KEY ? JSON.stringify({ theme: "dark", lowStimulation: true, textScale: 130 }) : null) };
    expect(loadPreferences(store)).toMatchObject({ theme: "dark", lowStimulation: true, textScale: 130 });
  });
  it("applies data attributes", () => {
    const el = document.createElement("html");
    applyToDocument(el, { ...defaultPreferences, lowStimulation: true, theme: "light" });
    expect(el.dataset.lowStim).toBe("true");
    expect(el.dataset.theme).toBe("light");
  });
});
