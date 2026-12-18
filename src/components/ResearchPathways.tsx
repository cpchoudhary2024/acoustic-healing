import Link from "next/link";
import { taxonomy } from "@/domain/registry";
import styles from "./ResearchPathways.module.css";

/** How people describe the experience, before the clinical name. */
const FEELINGS: { slug: string; feeling: string }[] = [
  { slug: "sleep-difficulty", feeling: "When sleep won't come" },
  { slug: "stress-anxiety", feeling: "When your mind won't settle" },
  { slug: "tinnitus", feeling: "When the ringing won't stop" },
  { slug: "attention", feeling: "When it's hard to focus" },
  { slug: "sound-sensitivity", feeling: "When everyday sound is too much" },
  { slug: "low-mood", feeling: "When you're feeling low" },
];

export function ResearchPathways() {
  const topics = FEELINGS.flatMap((f) => {
    const c = taxonomy.conditions.find((x) => x.slug === f.slug);
    return c ? [{ ...f, label: c.label }] : [];
  });
  return (
    <section className={styles.section} aria-labelledby="research-pathways-h">
      <div className={styles.intro}>
        <p className={styles.eyebrow}>Research &amp; conditions</p>
        <h2 id="research-pathways-h">When something feels harder</h2>
        <p>Sounds people use, what studies found, and questions to ask your doctor.</p>
      </div>
      <ul className={styles.topics} role="list">
        {topics.map((t) => (
          <li key={t.slug}>
            <Link href={`/conditions/${t.slug}`}>
              <span className={styles.feeling}>{t.feeling}</span>
              <span className={styles.label}>{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/conditions" className={styles.all}>All {taxonomy.conditions.length} topics →</Link>
    </section>
  );
}
