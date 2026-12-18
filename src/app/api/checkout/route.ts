/**
 * POST /api/checkout { planId } → { url } for Stripe Checkout.
 * Disabled (503) until NEXT_PUBLIC_PAYMENTS_ENABLED=true and STRIPE_SECRET_KEY are set.
 * Uses the Stripe REST API directly; no SDK dependency.
 */
import { NextResponse, type NextRequest } from "next/server";
import { findPlan, paymentsEnabled } from "@/domain/plans";

export async function POST(request: NextRequest) {
  if (!paymentsEnabled()) return NextResponse.json({ error: "Payments are not live yet. Everything is free during launch." }, { status: 503 });
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Checkout is not configured." }, { status: 503 });

  let planId: unknown;
  try {
    ({ planId } = (await request.json()) as { planId?: unknown });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const plan = typeof planId === "string" ? findPlan(planId) : undefined;
  const price = plan?.stripePriceEnv ? process.env[plan.stripePriceEnv] : undefined;
  if (!plan || !price) return NextResponse.json({ error: "Unknown plan." }, { status: 400 });

  const origin = process.env.SITE_URL ?? request.nextUrl.origin;
  const body = new URLSearchParams({
    mode: plan.interval === "once" ? "payment" : "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/pricing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing`,
    allow_promotion_codes: "true",
    "metadata[planId]": plan.id,
  });

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await res.json()) as { url?: string; error?: { message?: string } };
  if (!res.ok || !data.url) {
    console.error("stripe checkout failed", res.status, data.error?.message);
    return NextResponse.json({ error: "Checkout is unavailable right now." }, { status: 502 });
  }
  return NextResponse.json({ url: data.url });
}
