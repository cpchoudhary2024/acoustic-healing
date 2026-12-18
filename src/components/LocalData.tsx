"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PREFS_KEY, defaultPreferences } from "@/accessibility/preferences";
import { HISTORY_RETENTION_DAYS, type Favorite, type HistoryEntry } from "@/storage/localStore";
import { useLocalStore } from "@/storage/useLocalStore";
import { formatClock } from "@/audio/playbackMachine";
import { natureMedia } from "@/visuals/media";
import { usePreferences } from "./PreferencesProvider";
import styles from "./LocalData.module.css";

const END_TEXT: Record<HistoryEntry["endReason"], string> = { timer: "Finished", "user-stop": "Ended early", discomfort: "Stopped: too loud or uncomfortable" };

export function LocalData({ names }: { names: Record<string, string> }) {
  const { prefs, update } = usePreferences();
  const { store, ready } = useLocalStore();
  const [data, setData] = useState<{ history: HistoryEntry[]; favorites: Favorite[] } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const generation = useRef(0);
  const removalLock = useRef(false);
  const savedHeading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    if (!store) return;
    const request = ++generation.current;
    try {
      const [history, favorites] = await Promise.all([store.history(30), store.favorites()]);
      if (request === generation.current) {
        setData({ history, favorites });
        setLoadError(false);
      }
    } catch {
      if (request === generation.current) setLoadError(true);
    }
  }, [store]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads IndexedDB asynchronously; no render-derived state
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- request generation counter, not a DOM ref; invalidate pending reads on unmount
    return () => { generation.current++; };
  }, [load]);

  async function removeFavorite(sessionId: string) {
    if (!store || removalLock.current) return;
    removalLock.current = true;
    setRemoving(sessionId);
    try {
      await store.setFavorite(sessionId, false);
      setData(previous => previous && { ...previous, favorites: previous.favorites.filter(f => f.sessionId !== sessionId) });
      setMsg("Sound removed from your collection.");
      savedHeading.current?.focus();
    } catch {
      setMsg("This sound could not be removed. Please try again.");
    } finally {
      removalLock.current = false;
      setRemoving(null);
    }
  }

  async function exportData() {
    if (!store || busy) return;
    setBusy(true);
    let url: string | undefined;
    try {
      // Use already-sanitized preferences, including when browser storage is blocked.
      const exported = { ...(await store.exportAll()), preferences: prefs };
      url = URL.createObjectURL(new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "acoustic-healing-my-data.json";
      document.body.append(a);
      a.click();
      a.remove();
      setMsg("Your data download was requested.");
    } catch {
      setMsg("Your data could not be downloaded. Please try again.");
    } finally {
      if (url) { const downloadUrl = url; window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000); }
      setBusy(false);
    }
  }

  async function deleteAll() {
    if (busy || !window.confirm("Delete your history, saved sounds, check-ins and settings from this browser? This can't be undone.")) return;
    setBusy(true);
    try {
      await store?.clearAll();
      // Invalidate reads started before deletion so stale results cannot restore the cards.
      generation.current++;
      setData({ history: [], favorites: [] });
      update(defaultPreferences);
      localStorage.removeItem(PREFS_KEY);
      setMsg("Everything stored by this site in this browser was deleted.");
    } catch {
      setMsg("Some data could not be deleted. You can also clear this site's data in your browser settings.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <p className="meta" role="status">Opening your collection…</p>;
  const history = data?.history ?? [];
  const favorites = data?.favorites ?? [];
  const unavailable = !store;

  return <div className={styles.collection}>
    <p className="visually-hidden" role="status" aria-live="polite">{msg}</p>
    {msg && <p className={styles.message} aria-hidden="true">{msg}</p>}
    {loadError && <div role="alert" className="notice">
      <p>Your collection could not be loaded. Your saved sounds have not been deleted.</p>
      <button type="button" className="btn btn-secondary" onClick={() => void load()}>Try loading again</button>
    </div>}
    {unavailable && <p className="notice">This browser does not allow local storage here. You can still explore and listen; saving and history are unavailable.</p>}
    {store && !data && !loadError && <p className="meta" role="status">Loading saved sounds…</p>}

    {(data || unavailable) && <>
      <section aria-labelledby="fav-h">
        <div className={styles.sectionHeading}><div><h2 id="fav-h" ref={savedHeading} tabIndex={-1}>Saved sounds</h2></div><Link href="/library">Browse the library →</Link></div>
        {favorites.length === 0 ? <div className={styles.empty}>
          <span className={styles.emptyMark} aria-hidden="true">♡</span>
          <h3>A little space for your favorites.</h3>
          <p>When a sound feels right, save it in the player. It will be waiting here next time.</p>
          <Link className="btn btn-secondary" href="/library">Explore the sounds</Link>
        </div> : <ul className={styles.cards}>
          {favorites.map(f => {
            const name = names[f.sessionId];
            const media = name ? natureMedia(f.sessionId) : undefined;
            return <li key={f.sessionId} className={styles.card}>
              {name ? <Link className={styles.soundLink} href={`/session/${f.sessionId}`}>
                <div className={styles.art}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- local lazy poster; no video or optimizer requests */}
                  {media ? <img src={media.poster} alt="" loading="lazy" width="640" height="400" /> : <span aria-hidden="true" className={styles.soundMark}>≈</span>}
                  <span className={styles.listen}>Open sound <span aria-hidden="true">↗</span></span>
                </div>
                <div className={styles.cardCopy}><h3>{name}</h3><p>{media?.mood ?? "A steady space to listen"}</p></div>
              </Link> : <div className={styles.cardCopy}><h3>Sound no longer available</h3><p>You can remove it from your collection.</p></div>}
              <button type="button" className={styles.remove} aria-label={`Remove ${name ?? "unavailable sound"} from saved sounds`} disabled={removing !== null || busy} onClick={() => void removeFavorite(f.sessionId)}>{removing === f.sessionId ? "Removing…" : "Remove"}</button>
            </li>;
          })}
        </ul>}
      </section>

      <section aria-labelledby="hist-h">
        <div className={styles.sectionHeading}><div><h2 id="hist-h">Recent listening</h2></div></div>
        {history.length === 0 ? <p className="muted">Sessions you play will show up here.</p> : <ul className={styles.history}>
          {history.map(h => <li key={h.id}>
            <div><strong>{names[h.sessionId] ?? "Sound no longer available"}</strong><p className="meta m-0">{new Date(h.startedAt).toLocaleDateString(undefined, { dateStyle: "medium" })} · {formatClock(h.listenedSec)} listened · {END_TEXT[h.endReason]}</p></div>
            {names[h.sessionId] && h.endReason !== "discomfort" && <Link className="btn btn-secondary" href={`/session/${h.sessionId}`} aria-label={`Listen again to ${names[h.sessionId]}`}>Listen again <span aria-hidden="true">↗</span></Link>}
          </li>)}
        </ul>}
        <p className="meta">History older than {HISTORY_RETENTION_DAYS} days is removed automatically. No streaks, scores or targets.</p>
      </section>
    </>}

    <section aria-labelledby="ctl-h" className={styles.privacy}>
      <div><h2 id="ctl-h">Your data</h2><p>Download a copy or clear this browser&apos;s saved sounds, listening history and settings whenever you like.</p></div>
      <div className={styles.privacyActions}>
        <button type="button" className="btn btn-secondary" onClick={() => void exportData()} disabled={!store || busy}>Download my data</button>
        <button type="button" className="btn btn-quiet" onClick={() => void deleteAll()} disabled={busy || removing !== null}>Delete everything</button>
      </div>
    </section>
  </div>;
}
