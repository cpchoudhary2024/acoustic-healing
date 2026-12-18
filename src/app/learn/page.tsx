import type { Metadata } from "next";
export const metadata: Metadata = { title: "Learn about sound" };

export default function Learn() {
  return (
    <article className="prose">
      <h1>Learn about sound</h1>
      <h2>White, pink and brown noise</h2>
      <p>These names describe how a sound&apos;s energy is spread across pitch (frequency). They describe the sound, not a health effect.</p>
      <ul>
        <li><strong>White noise</strong> has about equal power at every frequency. It sounds bright, like a hiss.</li>
        <li><strong>Pink noise</strong> has about equal power in every octave. Power falls about 3 dB per octave as pitch rises. It sounds softer, like steady rain.</li>
        <li><strong>Brown noise</strong> falls about 6 dB per octave, so low frequencies dominate. It sounds like a deep rumble.</li>
      </ul>
      <p>A noise&apos;s colour alone is not evidence that it helps with any condition. Where research exists, it is about a specific use in specific people.</p>
      <h2>Volume on a screen is not loudness at your ear</h2>
      <p>A website controls the digital level of a sound. It cannot know how loud the sound is at your ear. That depends on your device, your headphones and how they fit. So we never show a decibel (dB SPL) reading for your listening.</p>
    </article>
  );
}
