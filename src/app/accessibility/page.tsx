import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Accessibility" };

export default function Accessibility() {
  return (
    <article className="prose">
      <h1>Accessibility</h1>
      <p>We aim to meet WCAG 2.2 Level AA as a minimum. We also design for people who are sensitive to motion, sound or visual busyness.</p>
      <h2>What you can change</h2>
      <p><Link href="/settings">Display &amp; comfort settings</Link> offers low-stimulation mode, reduced motion, light, dark and very dim colour modes, and larger text. We always respect your device&apos;s reduced-motion and high-contrast settings.</p>
      <h2>Sound and hearing</h2>
      <p>Everything about a session is also described in text. Where a sound works only through hearing, we say so. We don&apos;t offer a visual as if it were an equal alternative.</p>
      <h2>Current status</h2>
      <p>Automated accessibility checks run on every build. Testing with people using screen readers and other assistive technology has not been done yet, so we do not claim full conformance.</p>
    </article>
  );
}
