import type { Metadata } from "next";
export const metadata: Metadata = { title: "What we do not claim" };

export default function WhatWeDontKnow() {
  return (
    <article className="prose">
      <h1>What we do not claim</h1>
      <ul>
        <li>We do not claim that any sound cures, heals or reverses a disease.</li>
        <li>We do not claim that particular tunings, such as 432 Hz or 528 Hz, have special medical effects.</li>
        <li>We do not claim that binaural beats reliably change brain activity or mental state.</li>
        <li>We do not claim that 40 Hz sound treats dementia or Alzheimer&apos;s disease. Research is ongoing.</li>
        <li>We do not claim that phone vibration is vibroacoustic therapy.</li>
        <li>We do not claim to know how loud a sound is at your ear.</li>
      </ul>
      <p>When research is mixed, small or missing, we say so on the relevant page.</p>
    </article>
  );
}
