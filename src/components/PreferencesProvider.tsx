"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { applyToDocument, defaultPreferences, loadPreferences, savePreferences, type Preferences } from "@/accessibility/preferences";

interface Ctx {
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  saved: boolean;
}
const PrefsContext = createContext<Ctx>({ prefs: defaultPreferences, update: () => {}, saved: true });

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(defaultPreferences);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    // Read after mount: storage is unavailable during SSR. The boot script already applied these pre-paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from browser storage
    setPrefs(loadPreferences(safeStorage()));
  }, []);

  const update = useCallback((patch: Partial<Preferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      applyToDocument(document.documentElement, next);
      setSaved(savePreferences(safeStorage(), next));
      return next;
    });
  }, []);

  return <PrefsContext.Provider value={{ prefs, update, saved }}>{children}</PrefsContext.Provider>;
}

export const usePreferences = () => useContext(PrefsContext);

function safeStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined; // private mode / blocked storage: preferences apply for this visit only
  }
}
