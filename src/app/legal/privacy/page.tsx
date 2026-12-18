import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy" };
export default function Privacy() {
  return (
    <article className="prose">
      <h1>Privacy</h1>
      <p className="notice notice-review">Draft. This notice describes how the site currently behaves. It has not had legal review.</p>
      <ul>
        <li>No account is needed.</li>
        <li>This site does not include listening analytics or advertising trackers. Optional external players, when you choose to load them, use the provider&apos;s own services and privacy rules.</li>
        <li>Your display and comfort settings are stored only in your browser. You can delete them on the <a href="/my">Your data</a> page.</li>
        <li>Recorded sounds and scene footage are delivered over the network when requested. Some steady sounds are generated in your browser. We never ask for microphone access.</li>
      </ul>
    </article>
  );
}
