"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PREMIUM_MONTHLY_USD, formatOfferDate, launchOfferActive, offerDaysLeft, offerHasFutureDate } from "@/domain/plans";

const DISMISS_KEY = "ah.launchBanner.dismissedOn";

/** Site-wide launch offer. Calm, honest and dismissible. Hidden during immersive playback via CSS. */
export function LaunchBanner() {
  const [visible, setVisible] = useState(false);
  const [days, setDays] = useState<number | null>(null);
  const [dated, setDated] = useState(true);

  useEffect(() => {
    if (!launchOfferActive()) return;
    const today = new Date().toISOString().slice(0, 10);
    let dismissed: string | null = null;
    try { dismissed = localStorage.getItem(DISMISS_KEY); } catch { /* storage blocked: still show */ }
    // Set after mount to avoid a hydration mismatch on the date-dependent copy.
    const id = requestAnimationFrame(() => { setDays(offerDaysLeft()); setDated(offerHasFutureDate()); setVisible(dismissed !== today); });
    return () => cancelAnimationFrame(id);
  }, []);

  if (!visible) return null;

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, new Date().toISOString().slice(0, 10)); } catch { /* ignore */ }
    setVisible(false);
  }

  return (
    <aside className="launch-banner" aria-label="Launch offer">
      <div className="container launch-banner-inner">
        <p className="m-0">
          <span className="launch-badge">Launch offer</span>{" "}
          <strong>{dated ? <>Everything is free until {formatOfferDate()}.</> : "Everything is free during our launch."}</strong>{" "}
          <span className="launch-sub">Then ${PREMIUM_MONTHLY_USD}/month{dated && days !== null && days <= 14 ? `. ${days} day${days === 1 ? "" : "s"} left` : ""}.</span>
        </p>
        <div className="launch-actions">
          <Link className="btn btn-primary btn-compact" href="/pricing">What&apos;s included</Link>
          <button type="button" className="btn btn-quiet btn-compact" onClick={dismiss} aria-label="Hide launch offer for today">Hide</button>
        </div>
      </div>
    </aside>
  );
}
