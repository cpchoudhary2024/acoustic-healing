import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of use" };

const UPDATED = "19 December 2026";

export default function Terms() {
  return (
    <article className="prose terms">
      <h1>Terms of use</h1>
      <p className="meta">Last updated {UPDATED}</p>
      <p>
        Acoustic Healing is a listening site made by Chandra Prakash Choudhary. By using it you agree to these terms.
        They are short on purpose. If something here is unclear, ask before you rely on it.
      </p>

      <h2>What this is, and what it isn&apos;t</h2>
      <p>
        The sounds here are for relaxation, sleep and focus. They are not medical treatment, and nothing on the site
        is a diagnosis or a substitute for advice from a doctor, audiologist or therapist. The research pages describe
        what studies have found, including their limits; they don&apos;t promise that a sound will work for you.
        If you have a health concern, especially about your hearing, sleep or mood, please talk to a professional.
      </p>

      <h2>Listening safely</h2>
      <ul>
        <li>Start with your device volume low. The volume slider is relative; it can&apos;t measure how loud the sound is at your ear.</li>
        <li>Stop if you feel discomfort, ringing, pain or fullness in your ears.</li>
        <li>Don&apos;t listen while driving, operating machinery or anywhere you need to hear what&apos;s around you.</li>
        <li>Sleep sounds are meant to be quiet. If you leave one playing overnight, keep it at the lowest level that still helps.</li>
      </ul>
      <p>More detail is on the <Link href="/safety">safe listening</Link> page.</p>

      <h2>Your data</h2>
      <p>
        There are no accounts. Your saved sounds, mixes, history and settings stay in your browser on your device,
        and you can export or delete them from <Link href="/my">Saved</Link> at any time. The{" "}
        <Link href="/legal/privacy">privacy notice</Link> explains this in full.
      </p>

      <h2>Price</h2>
      <p>
        Everything is free during the launch period, which runs until 31 January 2027. Paid plans are not live and
        nothing can be charged today. If paid plans are introduced, the price and what it includes will be shown
        before you choose, and you will only pay if you decide to subscribe.
      </p>

      <h2>Who owns what</h2>
      <p>
        The original compositions, the wind chimes, the site design and the code are the work of Chandra Prakash
        Choudhary. Field recordings and classical performances belong to their creators and are used under the
        licences listed on the <Link href="/legal/credits">credits</Link> page; those licences, not these terms,
        govern how you may reuse them.
      </p>
      <p>
        You&apos;re welcome to listen as much as you like, share links, and share mixes you make. Please don&apos;t
        download and redistribute the original compositions, or present the site&apos;s content as your own.
      </p>

      <h2>Fair use of the site</h2>
      <p>
        Don&apos;t try to disrupt the service, get around its security, or scrape it at a scale that slows it down
        for others. Links to outside videos only load when you choose to play them; those videos are governed by
        the terms of the site that hosts them.
      </p>

      <h2>Availability and responsibility</h2>
      <p>
        The site is provided as it is. It is tested carefully, but it may sometimes be unavailable, change, or have
        mistakes. To the extent the law allows, Acoustic Healing isn&apos;t liable for losses that come from using or
        being unable to use it. Nothing here limits rights you have under consumer law that can&apos;t be waived.
      </p>

      <h2>Changes</h2>
      <p>
        If these terms change, the date at the top will change with them. Significant changes will be noted on the
        site before they take effect.
      </p>

      <h2>Questions</h2>
      <p>
        You can raise a question or report a problem on the project&apos;s{" "}
        <a href="https://github.com/cpchoudhary2024/acoustic-healing/issues" rel="noreferrer">issue tracker</a>.
      </p>
    </article>
  );
}
