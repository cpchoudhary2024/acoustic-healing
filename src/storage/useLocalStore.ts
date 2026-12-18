"use client";
import { useEffect, useState } from "react";
import { LocalStore } from "./localStore";

let shared: Promise<LocalStore | null> | null = null;

/** Opens the local store once per page. Resolves to null where IndexedDB is unavailable (e.g. some private modes). */
export function getLocalStore(): Promise<LocalStore | null> {
  if (!shared) {
    shared = LocalStore.available()
      ? LocalStore.open().catch((err: unknown) => {
          console.warn("[store] local storage unavailable", err instanceof Error ? err.message : "unknown");
          return null;
        })
      : Promise.resolve(null);
  }
  return shared;
}

export function useLocalStore(): { store: LocalStore | null; ready: boolean } {
  const [state, setState] = useState<{ store: LocalStore | null; ready: boolean }>({ store: null, ready: false });
  useEffect(() => {
    let alive = true;
    void getLocalStore().then((store) => alive && setState({ store, ready: true }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
