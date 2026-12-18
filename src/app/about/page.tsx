import type { Metadata } from "next";
import Link from "next/link";
import { CREATOR_NAME } from "@/domain/siteIdentity";
import { published, registry, taxonomy, wellness } from "@/domain/registry";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "About Acoustic Healing",
  description: `Created by ${CREATOR_NAME}. Learn about the listening library, research work and the standards behind Acoustic Healing.`,
};

export default function About() {
  return <article className={styles.page}>
    <header className={styles.header}>
      <p className={styles.eyebrow}>The project &amp; its creator</p>
      <h1>About Acoustic Healing</h1>
      <p>Sound is personal. A recording that helps one person settle can distract someone else. This project gives you room to choose.</p>
    </header>
    <section id="creator" className={styles.creator} aria-labelledby="creator-h">
      <div className={styles.initials} aria-hidden="true">CP</div>
      <div><p className={styles.eyebrow}>Created by</p><h2 id="creator-h">{CREATOR_NAME}</h2><p>I built Acoustic Healing to make calm easier to reach: carefully mastered recordings that play smoothly all night, and an honest reading of what research says about sound.</p></div>
    </section>
    <div className={styles.columns}>
      <section aria-labelledby="listening-about-h"><h2 id="listening-about-h">What you can use today</h2><p>Nature recordings, classical performances, original scores and adjustable sound. Choose a session length, save sounds you like, or use the night screen. No account is needed to listen.</p><p>Your saved sounds and listening history stay in your browser. Recorded audio is streamed when requested; some steady sounds are generated on your device.</p><Link href="/library">Explore the sound library →</Link></section>
      <section aria-labelledby="research-about-h"><h2 id="research-about-h">Grounded in research</h2><p>Every study is read for who took part, what was compared and what was measured, because a result in a hospital setting doesn&apos;t automatically carry over to a recording at home.</p><p>Condition pages bring that together with comfort listening and questions worth taking to your clinician.</p><Link href="/conditions">Research &amp; conditions →</Link></section>
    </div>
    <section className={styles.status} aria-labelledby="review-status-h">
      <div><p className={styles.eyebrow}>The library today</p><h2 id="review-status-h">What&apos;s here</h2></div>
      <dl><div><dt>Sounds to listen to</dt><dd>{wellness.filter((w) => w.status === "published").length}</dd></div><div><dt>Studies in review</dt><dd>{registry.evidence.length}</dd></div><div><dt>Conditions covered</dt><dd>{taxonomy.conditions.length}</dd></div></dl>
      {published.length === 0 && <p>Research summaries publish as each review completes. The library is for everyday wellness listening. No treatment protocol is available.</p>}
      <Link href="/about/methodology">How research is reviewed →</Link>
    </section>
    <section className={styles.standards} aria-labelledby="standards-h">
      <h2 id="standards-h">See for yourself</h2>
      <ul><li><Link href="/legal/credits">Recording sources and licences</Link><p>Who made the recordings and the permissions under which they are used.</p></li><li><Link href="/about/what-we-dont-know">Limits and uncertainties</Link><p>The distinction between a listening preference, an experimental idea and a supported health claim.</p></li><li><Link href="/safety">Safe listening</Link><p>Comfortable use, device limitations and when to stop.</p></li></ul>
    </section>
  </article>;
}
