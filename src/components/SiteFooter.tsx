import Link from "next/link";
import { CREATOR_NAME } from "@/domain/siteIdentity";
import { LogoMark } from "./Logo";
import styles from "./SiteFooter.module.css";

const COLUMNS = [
  { title: "Listen", links: [["/library", "Library"], ["/mix", "Make a mix"], ["/my", "Saved"]] },
  { title: "Research", links: [["/conditions", "Conditions"], ["/evidence", "Evidence"], ["/safety", "Safe listening"]] },
  { title: "About", links: [["/about", "Our story"], ["/legal/credits", "Credits"], ["/pricing", "Pricing"]] },
] as const;

export function SiteFooter() {
  return <footer className={`site-footer ${styles.footer}`}>
    <div className={`container ${styles.main}`}>
      <div className={styles.identity}>
        <Link href="/" className="brand" aria-label="Acoustic Healing, home"><LogoMark size={26} /><span className="brand-word">Acoustic <em>Healing</em></span></Link>
        <Link href="/about#creator" className={styles.creator}><span>Created by</span> <strong>{CREATOR_NAME}</strong></Link>
      </div>
      {COLUMNS.map(column => <nav key={column.title} aria-label={`${column.title} links`} className={styles.column}>
        <h2>{column.title}</h2>
        <ul>{column.links.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
      </nav>)}
    </div>
    <div className="container"><div className={styles.bottom}>
      <small>© {new Date().getFullYear()} Acoustic Healing · For general wellness, not medical care.</small>
      <nav aria-label="Legal"><Link href="/legal/privacy">Privacy</Link><Link href="/legal/terms">Terms</Link><Link href="/accessibility">Accessibility</Link></nav>
    </div></div>
  </footer>;
}
