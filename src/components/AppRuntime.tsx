"use client";
import { useEffect, useState } from "react";

/** Registers the service worker (production only) and shows a quiet offline notice. */
export function AppRuntime() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with the browser's network state after mount
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err: unknown) => {
        console.warn("[sw] registration failed; the site still works online", err instanceof Error ? err.name : "unknown");
      });
    }
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  if (online) return null;
  return (
    <div className="offline-banner" role="status">
      <div className="container">You&apos;re offline. Some saved pages may open, but recordings and scene footage may need a connection.</div>
    </div>
  );
}
