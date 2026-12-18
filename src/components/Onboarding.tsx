"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SENSITIVE_DEFAULT_VOLUME, type Preferences } from "@/accessibility/preferences";
import { usePreferences } from "./PreferencesProvider";

/**
 * Optional, skippable setup. Asks only what changes defaults:
 * listening setup and sound sensitivity. Never asks for a diagnosis.
 */
export function Onboarding() {
  const { update } = usePreferences();
  const [step, setStep] = useState(0);
  const h = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    h.current?.focus();
  }, [step]);

  const setup = (v: Preferences["listeningSetup"]) => {
    update({ listeningSetup: v });
    setStep(1);
  };
  const sensitive = (v: boolean | null) => {
    update({ soundSensitive: v, ...(v ? { defaultVolume: SENSITIVE_DEFAULT_VOLUME } : {}), onboardingDone: true });
    setStep(2);
  };

  if (step === 0)
    return (
      <section aria-labelledby="ob-h">
        <p className="step-count">Question 1 of 2</p>
        <h2 id="ob-h" ref={h} tabIndex={-1}>How do you usually listen?</h2>
        <ul className="option-list">
          <li><button type="button" className="btn btn-secondary" onClick={() => setup("headphones")}>Headphones or earbuds</button></li>
          <li><button type="button" className="btn btn-secondary" onClick={() => setup("speakers")}>Speakers (phone, laptop or room)</button></li>
          <li><button type="button" className="btn btn-secondary" onClick={() => setup("hearing-device")}>Hearing aids or cochlear implant</button></li>
          <li><button type="button" className="btn btn-secondary" onClick={() => setup("unsure")}>It varies / not sure</button></li>
        </ul>
        <p className="mt-5"><button type="button" className="btn btn-quiet" onClick={() => setStep(1)}>Skip</button></p>
      </section>
    );

  if (step === 1)
    return (
      <section aria-labelledby="ob-h">
        <p className="step-count">Question 2 of 2</p>
        <h2 id="ob-h" ref={h} tabIndex={-1}>Do everyday sounds often feel too loud to you?</h2>
        <p className="muted">If so, we&apos;ll start sounds quieter and show softer sounds first. You can change this any time.</p>
        <ul className="option-list">
          <li><button type="button" className="btn btn-secondary" onClick={() => sensitive(true)}>Yes, often</button></li>
          <li><button type="button" className="btn btn-secondary" onClick={() => sensitive(false)}>No</button></li>
          <li><button type="button" className="btn btn-secondary" onClick={() => sensitive(null)}>Prefer not to say</button></li>
        </ul>
      </section>
    );

  return (
    <section aria-labelledby="ob-h" className="stack">
      <h2 id="ob-h" ref={h} tabIndex={-1}>All set</h2>
      <p>Your answers are saved only in this browser. You can change them in <Link href="/settings">Display &amp; comfort</Link>.</p>
      <p><Link className="btn btn-primary" href="/">Go to home</Link></p>
    </section>
  );
}
