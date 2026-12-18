import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { HISTORY_MAX_ENTRIES, LocalStore, continueCandidate, preferredSession, type HistoryEntry } from "@/storage/localStore";

const h = (i: number, over: Partial<HistoryEntry> = {}): HistoryEntry => ({ id: `h${i}`, sessionId: "wl-pink-noise", startedAt: Date.now() - i * 1000, plannedSec: 1800, listenedSec: 60, endReason: "timer", ...over });

describe("LocalStore", () => {
  it("stores history, favorites and reflections, exports and clears", async () => {
    const s = await LocalStore.open(new IDBFactory());
    await s.addHistory(h(1));
    await s.setFavorite("wl-soft-surf", true);
    await s.addReflection({ historyId: "h1", sessionId: "wl-pink-noise", comfort: "comfortable", createdAt: Date.now() });
    const dump = await s.exportAll();
    expect(dump.history).toHaveLength(1);
    expect(dump.favorites.map((f) => f.sessionId)).toEqual(["wl-soft-surf"]);
    expect(dump.reflections).toHaveLength(1);
    await s.setFavorite("wl-soft-surf", false);
    expect(await s.favorites()).toEqual([]);
    await s.clearAll();
    expect((await s.exportAll()).history).toEqual([]);
  });

  it("prunes old and excess history (data minimization)", async () => {
    const s = await LocalStore.open(new IDBFactory());
    await s.addHistory(h(0, { id: "old", startedAt: Date.now() - 400 * 86_400_000 }));
    expect((await s.history()).map((x) => x.id)).not.toContain("old");
    for (let i = 0; i < HISTORY_MAX_ENTRIES + 5; i++) await s.addHistory(h(i + 10));
    expect((await s.history(Infinity)).length).toBe(HISTORY_MAX_ENTRIES);
  }, 30_000);

  it("stores no free-text fields", async () => {
    const s = await LocalStore.open(new IDBFactory());
    await s.addHistory(h(1));
    const keys = Object.keys((await s.history())[0]!);
    expect(keys.sort()).toEqual(["endReason", "id", "listenedSec", "plannedSec", "sessionId", "startedAt"]);
  });
});

describe("derived signals", () => {
  it("preferred session needs repeated comfortable use", () => {
    expect(preferredSession([h(1)])).toBeNull();
    expect(preferredSession([h(1), h(2), h(3, { sessionId: "wl-soft-surf" })])).toBe("wl-pink-noise");
    expect(preferredSession([h(1, { endReason: "discomfort" }), h(2, { endReason: "discomfort" })])).toBeNull();
  });
  it("offers continue only for recent user-stopped sessions", () => {
    expect(continueCandidate([h(1, { endReason: "user-stop" })])?.id).toBe("h1");
    expect(continueCandidate([h(1, { endReason: "discomfort" })])).toBeNull();
    expect(continueCandidate([h(1, { endReason: "timer" })])).toBeNull();
  });
});
