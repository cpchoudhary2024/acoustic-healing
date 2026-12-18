"use client";
import Link from "next/link";
import { useState } from "react";
import { type PlanId, paymentsEnabled, launchOfferActive } from "@/domain/plans";
import { QUICK_CALM_ID } from "@/domain/registry";

/** While payments are off this invites listening; once on, it starts Stripe Checkout. */
export function CheckoutButton({ planId }: { planId: PlanId }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!paymentsEnabled() || launchOfferActive()) {
    return <Link className="btn btn-secondary" href={`/session/${QUICK_CALM_ID}?quick=1`}>Free right now</Link>;
  }

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ planId }) });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Checkout is unavailable right now.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout is unavailable right now.");
      setBusy(false);
    }
  }

  return (
    <div className="stack-sm">
      <button type="button" className="btn btn-primary" onClick={start} disabled={busy}>{busy ? "Opening secure checkout…" : "Choose plan"}</button>
      {error && <p className="meta m-0" role="alert">{error}</p>}
    </div>
  );
}
