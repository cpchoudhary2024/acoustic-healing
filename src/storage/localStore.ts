/**
 * Local-first personal data.
 * IndexedDB, versioned migrations, never transmitted. Holds no free text and no
 * diagnosis: only which sound was used, for how long, how it ended, and optional
 * comfort/helpfulness taps.
 */

export const DB_NAME = "acoustic-healing-local";
export const DB_VERSION = 1;

export type EndReason = "timer" | "user-stop" | "discomfort";

export interface HistoryEntry {
  id: string;
  /** Wellness environment or protocol id. */
  sessionId: string;
  startedAt: number;
  plannedSec: number | null;
  listenedSec: number;
  endReason: EndReason;
}

export interface Favorite {
  sessionId: string;
  savedAt: number;
}

/** Optional after-session check-in. Subjective comfort only; never used as efficacy evidence. */
export interface Reflection {
  historyId: string;
  sessionId: string;
  comfort: "comfortable" | "too-loud" | "not-for-me";
  helpful?: "yes" | "unsure" | "no";
  createdAt: number;
}

type Migration = (db: IDBDatabase) => void;
/** Index = target version - 1. Append only; never edit a shipped migration. */
const MIGRATIONS: Migration[] = [
  (db) => {
    const h = db.createObjectStore("history", { keyPath: "id" });
    h.createIndex("startedAt", "startedAt");
    db.createObjectStore("favorites", { keyPath: "sessionId" });
    const r = db.createObjectStore("reflections", { keyPath: "historyId" });
    r.createIndex("sessionId", "sessionId");
  },
];

/** History older than this is pruned automatically (data minimization). */
export const HISTORY_RETENTION_DAYS = 180;
export const HISTORY_MAX_ENTRIES = 500;

export class LocalStore {
  private constructor(private readonly db: IDBDatabase) {}

  static available(): boolean {
    try {
      return typeof indexedDB !== "undefined";
    } catch {
      return false;
    }
  }

  static open(factory: IDBFactory = indexedDB): Promise<LocalStore> {
    return new Promise((resolve, reject) => {
      const req = factory.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = req.result;
        for (let v = ev.oldVersion; v < DB_VERSION; v++) MIGRATIONS[v]?.(db);
      };
      req.onsuccess = () => resolve(new LocalStore(req.result));
      req.onerror = () => reject(req.error ?? new Error("indexeddb-open-failed"));
      req.onblocked = () => reject(new Error("indexeddb-blocked"));
    });
  }

  private tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      const t = this.db.transaction(store, mode);
      const s = t.objectStore(store);
      const req = fn(s);
      let result: T | undefined;
      if (req) req.onsuccess = () => (result = req.result);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error ?? new Error("indexeddb-tx-failed"));
      t.onabort = () => reject(t.error ?? new Error("indexeddb-tx-aborted"));
    });
  }

  async addHistory(e: HistoryEntry) {
    await this.tx("history", "readwrite", (s) => s.put(e));
    await this.prune();
  }

  async history(limit = 50): Promise<HistoryEntry[]> {
    const all = ((await this.tx<HistoryEntry[]>("history", "readonly", (s) => s.getAll())) ?? []) as HistoryEntry[];
    return all.sort((a, b) => b.startedAt - a.startedAt).slice(0, limit);
  }

  async prune(now = Date.now()) {
    const all = ((await this.tx<HistoryEntry[]>("history", "readonly", (s) => s.getAll())) ?? []) as HistoryEntry[];
    const cutoff = now - HISTORY_RETENTION_DAYS * 86_400_000;
    const sorted = all.sort((a, b) => b.startedAt - a.startedAt);
    const drop = sorted.filter((e, i) => e.startedAt < cutoff || i >= HISTORY_MAX_ENTRIES);
    for (const e of drop) {
      await this.tx("history", "readwrite", (s) => s.delete(e.id));
      await this.tx("reflections", "readwrite", (s) => s.delete(e.id));
    }
  }

  async setFavorite(sessionId: string, on: boolean) {
    if (on) await this.tx("favorites", "readwrite", (s) => s.put({ sessionId, savedAt: Date.now() } satisfies Favorite));
    else await this.tx("favorites", "readwrite", (s) => s.delete(sessionId));
  }

  async favorites(): Promise<Favorite[]> {
    const all = ((await this.tx<Favorite[]>("favorites", "readonly", (s) => s.getAll())) ?? []) as Favorite[];
    return all.sort((a, b) => b.savedAt - a.savedAt);
  }

  async addReflection(r: Reflection) {
    await this.tx("reflections", "readwrite", (s) => s.put(r));
  }

  async reflections(): Promise<Reflection[]> {
    return ((await this.tx<Reflection[]>("reflections", "readonly", (s) => s.getAll())) ?? []) as Reflection[];
  }

  /** Everything we hold, for the user's own export. */
  async exportAll() {
    return { exportedAt: new Date().toISOString(), schemaVersion: DB_VERSION, history: await this.history(Infinity), favorites: await this.favorites(), reflections: await this.reflections() };
  }

  async clearAll() {
    for (const s of ["history", "favorites", "reflections"]) await this.tx(s, "readwrite", (st) => st.clear());
  }

  close() {
    this.db.close();
  }
}

/** Most-used session among recent history; a preference signal only, never a diagnosis. */
export function preferredSession(history: HistoryEntry[]): string | null {
  const counts = new Map<string, number>();
  for (const h of history) if (h.endReason !== "discomfort") counts.set(h.sessionId, (counts.get(h.sessionId) ?? 0) + 1);
  let best: string | null = null;
  let n = 1; // needs at least 2 uses to count as a preference
  for (const [k, v] of counts) if (v > n) [best, n] = [k, v];
  return best;
}

/** Last session that was stopped early by the user (not by discomfort): a candidate to continue. */
export function continueCandidate(history: HistoryEntry[], now = Date.now()): HistoryEntry | null {
  const last = history[0];
  if (!last) return null;
  if (last.endReason !== "user-stop") return null;
  if (now - last.startedAt > 3 * 86_400_000) return null;
  return last;
}
