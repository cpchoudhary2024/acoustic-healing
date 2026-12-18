/**
 * Plans, prices and the launch offer. Single source of truth for pricing copy,
 * the /pricing page, the launch banner and the checkout API.
 *
 * Payments stay off until NEXT_PUBLIC_PAYMENTS_ENABLED=true and the Stripe variables
 * in .env.example are set. While off, every feature is free.
 *
 * The regular price is presented as the price *after launch*, never as a
 * former price that was "slashed". Do not invent strike-through discounts.
 */

export type PlanId = "free" | "premium-monthly" | "premium-yearly";

export type Plan = {
  id: PlanId;
  name: string;
  priceUsd: number;
  interval: "month" | "year" | "once" | null;
  /** Env var holding the Stripe Price id. Server-only. */
  stripePriceEnv?: string;
  tagline: string;
  features: string[];
  highlight?: boolean;
};

export const PREMIUM_MONTHLY_USD = 9.99;
export const PREMIUM_YEARLY_USD = 69.99;

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    priceUsd: 0,
    interval: null,
    tagline: "Always free. Calm in one tap.",
    features: ["Quick calm (one tap)", "A rotating set of nature sounds", "Sessions up to 30 minutes", "Safe-listening guidance"],
  },
  {
    id: "premium-monthly",
    name: "Premium",
    priceUsd: PREMIUM_MONTHLY_USD,
    interval: "month",
    stripePriceEnv: "STRIPE_PRICE_PREMIUM_MONTHLY",
    tagline: "The full sanctuary, every night.",
    highlight: true,
    features: [
      "The full library: nature, instrumental, classical, tones and noise",
      "All-night playback with long, gentle crossfades",
      "Environment mixer and cinematic living scenes",
      "Night screen for bedside, TV and Bluetooth speakers",
      "New sounds every month",
    ],
  },
  {
    id: "premium-yearly",
    name: "Premium yearly",
    priceUsd: PREMIUM_YEARLY_USD,
    interval: "year",
    stripePriceEnv: "STRIPE_PRICE_PREMIUM_YEARLY",
    tagline: "Everything in Premium. Save over 40%.",
    features: ["Everything in Premium", "Works out to about $5.83 a month"],
  },
];

export function findPlan(id: string): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

export function formatPrice(plan: Pick<Plan, "priceUsd" | "interval">): string {
  if (plan.priceUsd === 0) return "$0";
  const amount = `$${plan.priceUsd.toFixed(plan.priceUsd % 1 === 0 ? 0 : 2)}`;
  return plan.interval === "month" ? `${amount}/month` : plan.interval === "year" ? `${amount}/year` : `${amount} once`;
}

/** Payments switch. Public so the client can render the right buttons. */
export function paymentsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";
}

/**
 * Launch offer: everything free until this date (inclusive, UTC).
 * Override with NEXT_PUBLIC_LAUNCH_FREE_UNTIL=YYYY-MM-DD.
 */
export const DEFAULT_LAUNCH_FREE_UNTIL = "2027-01-31";

export function launchFreeUntil(): Date {
  const raw = process.env.NEXT_PUBLIC_LAUNCH_FREE_UNTIL ?? DEFAULT_LAUNCH_FREE_UNTIL;
  const d = new Date(`${raw}T23:59:59Z`);
  return Number.isNaN(d.getTime()) ? new Date(`${DEFAULT_LAUNCH_FREE_UNTIL}T23:59:59Z`) : d;
}

export function launchOfferActive(now: Date = new Date()): boolean {
  return !paymentsEnabled() || now.getTime() <= launchFreeUntil().getTime();
}

/** True when the configured end date is still ahead, so a dated promise can be shown. */
export function offerHasFutureDate(now: Date = new Date()): boolean {
  return now.getTime() <= launchFreeUntil().getTime();
}

export function formatOfferDate(d: Date = launchFreeUntil()): string {
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Whole days left in the offer (never negative). */
export function offerDaysLeft(now: Date = new Date()): number {
  return Math.max(0, Math.ceil((launchFreeUntil().getTime() - now.getTime()) / 86_400_000));
}

/**
 * Entitlement check. During the launch offer (or while payments are off) every
 * listener has Premium. Once payments launch, this reads the stored entitlement.
 */
export function hasPremium(stored: { premiumUntil?: number | null } | null, now: Date = new Date()): boolean {
  if (launchOfferActive(now)) return true;
  return Boolean(stored?.premiumUntil && stored.premiumUntil > now.getTime());
}
