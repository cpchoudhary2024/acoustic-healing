import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { PLANS, formatPrice, hasPremium, launchOfferActive, offerDaysLeft } from "@/domain/plans";
import { verifyStripeSignature } from "@/payments/stripeSignature";

afterEach(() => vi.unstubAllEnvs());

describe("plans", () => {
  it("formats prices", () => {
    expect(formatPrice({ priceUsd: 19.99, interval: "month" })).toBe("$19.99/month");
    expect(formatPrice({ priceUsd: 69.99, interval: "year" })).toBe("$69.99/year");
    expect(formatPrice({ priceUsd: 0, interval: null })).toBe("$0");
  });
  it("every paid plan names a Stripe price env var", () => {
    for (const p of PLANS.filter((p) => p.priceUsd > 0)) expect(p.stripePriceEnv).toMatch(/^STRIPE_PRICE_/);
  });
  it("everyone has premium while payments are off", () => {
    vi.stubEnv("NEXT_PUBLIC_PAYMENTS_ENABLED", "false");
    expect(launchOfferActive(new Date("2030-01-01"))).toBe(true);
    expect(hasPremium(null, new Date("2030-01-01"))).toBe(true);
  });
  it("after the offer with payments on, premium needs an entitlement", () => {
    vi.stubEnv("NEXT_PUBLIC_PAYMENTS_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_LAUNCH_FREE_UNTIL", "2027-01-31");
    const after = new Date("2027-02-02T00:00:00Z");
    expect(launchOfferActive(new Date("2027-01-31T12:00:00Z"))).toBe(true);
    expect(hasPremium(null, after)).toBe(false);
    expect(hasPremium({ premiumUntil: after.getTime() + 1000 }, after)).toBe(true);
    expect(offerDaysLeft(after)).toBe(0);
  });
});

describe("stripe signature", () => {
  const secret = "whsec_test";
  const sign = (payload: string, t: number) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;
  it("accepts a valid recent signature", () => {
    expect(verifyStripeSignature("{}", sign("{}", 1000), secret, 1100)).toBe(true);
  });
  it("rejects tampered, stale or missing signatures", () => {
    expect(verifyStripeSignature("{\"a\":1}", sign("{}", 1000), secret, 1100)).toBe(false);
    expect(verifyStripeSignature("{}", sign("{}", 1000), secret, 2000)).toBe(false);
    expect(verifyStripeSignature("{}", null, secret, 1000)).toBe(false);
  });
});
