import type { Metadata } from "next";
import { ProfessionalCareNotice } from "@/components/ProfessionalCareNotice";
export const metadata: Metadata = { title: "Safety and safe listening" };

export default function Safety() {
  return (
    <article className="prose stack">
      <h1>Safety and safe listening</h1>
      <section aria-labelledby="low-h">
        <h2 id="low-h">Start low</h2>
        <ul>
          <li>Turn your device volume down before you press play. Every sound here fades in gradually.</li>
          <li>Raise the volume only until the sound is comfortable. Louder does not mean more effect.</li>
          <li>Take breaks during long listening.</li>
          <li>Stop if you notice discomfort, ringing, pain or a feeling of fullness in your ears. The player has a &ldquo;too loud or uncomfortable&rdquo; button that stops the sound quickly.</li>
        </ul>
      </section>
      <section aria-labelledby="who-h">
        <h2 id="who-h">Take extra care if you have</h2>
        <p>Tinnitus, sensitivity to sound, hearing loss, migraine, or dizziness and balance problems. Sound experiences can affect these, so start quieter and stop if symptoms get worse.</p>
      </section>
      <section aria-labelledby="dose-h">
        <h2 id="dose-h">How safe-listening limits work</h2>
        <p>
          Safe-listening guidance from the World Health Organization and ITU uses a weekly sound exposure limit. Exposure depends on both loudness and time. This is a limit to stay under, not a level to aim for. Because a website can&apos;t measure loudness at your ear, we can&apos;t tell you your exposure. {" "}
          <a href="https://www.who.int/publications/i/item/9789241515276" rel="noreferrer">WHO-ITU safe listening standard</a>.
        </p>
      </section>
      <ProfessionalCareNotice />
      <p className="muted">Safety guidance for specific conditions will be added after clinical review.</p>
    </article>
  );
}
