/**
 * POST /api/stripe/webhook. Verifies the Stripe-Signature header (HMAC-SHA256, 5-minute tolerance).
 * Subscriptions are recorded once accounts exist; until then events are verified and logged.
 */
import { NextResponse, type NextRequest } from "next/server";
import { verifyStripeSignature } from "@/payments/stripeSignature";


export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }
  const event = JSON.parse(payload) as { type: string; data: { object: { id: string; metadata?: { planId?: string } } } };
  switch (event.type) {
    case "checkout.session.completed":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      console.warn("stripe event received", event.type, event.data.object.id);
      break;
    default:
      break;
  }
  return NextResponse.json({ received: true });
}
