import type { Metadata } from "next";
import Link from "next/link";
import { PLANS, PREMIUM_MONTHLY_USD, formatOfferDate, formatPrice, launchOfferActive, offerHasFutureDate } from "@/domain/plans";
import { CheckoutButton } from "@/components/CheckoutButton";
import { QUICK_CALM_ID } from "@/domain/registry";

export const metadata: Metadata = {
  title: "Pricing: free during launch",
  description: `Every sound, scene and all-night mode is free during launch (until ${formatOfferDate()}). Premium will be $${PREMIUM_MONTHLY_USD}/month after launch.`,
};

export default function PricingPage() {
  const offer = launchOfferActive();
  return (
    <div className="stack pricing-page">
      <header className="stack pricing-hero">
        <p className="small-label">Launch offer</p>
        <h1 className="m-0">{offer ? (offerHasFutureDate() ? <>Everything is free until {formatOfferDate()}.</> : "Everything is free during our launch.") : "Choose your calm."}</h1>
        <p className="lead m-0">
          {offer
            ? <>You get the full Premium sanctuary at no cost while we launch. After that, Premium will be ${PREMIUM_MONTHLY_USD}/month. No card needed now, and nothing renews by surprise.</>
            : "Start free. Upgrade when it becomes part of your nights."}
        </p>
        <div className="row">
          <Link className="btn btn-primary btn-large" href={`/session/${QUICK_CALM_ID}?quick=1`}>Feel calmer now</Link>
          <Link className="btn btn-secondary" href="/library">Explore the library</Link>
        </div>
      </header>

      <ul className="plan-grid" role="list">
        {PLANS.map((plan) => (
          <li key={plan.id} className={`plan-card${plan.highlight ? " plan-card-highlight" : ""}`}>
            <h2 className="m-0">{plan.name}</h2>
            <p className="plan-price m-0">
              {offer && plan.id !== "free" ? <><span className="plan-price-now">Free now</span> <span className="plan-price-then">then {formatPrice(plan)}</span></> : formatPrice(plan)}
            </p>
            <p className="meta m-0">{plan.tagline}</p>
            <ul className="plan-features">
              {plan.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
            {plan.id !== "free" && <div className="plan-cta"><CheckoutButton planId={plan.id} /></div>}
          </li>
        ))}
      </ul>

      <section className="stack" aria-labelledby="why-h">
        <h2 id="why-h">What you are paying for</h2>
        <ul className="value-list">
          <li><strong>Real recordings, carefully mastered.</strong> Every sound is checked for loop seams and harsh peaks, and loudness is matched between sounds.</li>
          <li><strong>All-night playback.</strong> Long, smooth crossfades that stay within one mood, built to stay out of the way while you sleep.</li>
          <li><strong>Your own mixes.</strong> Layer up to four sounds, set each level while it plays, save the blends you love and share them with a link.</li>
          <li><strong>A fade that follows you to sleep.</strong> Choose 20, 30 or 45 minutes and the sound lowers gently, then stays soft all night.</li>
          <li><strong>Your devices.</strong> Phone, laptop, a TV (cast your browser tab) and Bluetooth speakers, with lock-screen controls where your browser supports them.</li>
          <li><strong>Private by design.</strong> Your listening history stays on your device. No ads.</li>
        </ul>
      </section>

      <details className="disclosure">
        <summary>Questions</summary>
        <p><strong>Will I be charged when the free period ends?</strong> No. We never ask for a card during the free launch period. You will choose whether to subscribe.</p>
        <p><strong>Is this a medical treatment?</strong> No. Acoustic Healing is a wellness and relaxation product, not a substitute for professional care. <Link href="/safety">Safe listening</Link> · <Link href="/support">Get support</Link></p>
      </details>
    </div>
  );
}
