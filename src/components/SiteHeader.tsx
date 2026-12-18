"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { LogoMark } from "./Logo";

const GROUPS = [
  {
    title: "Listen",
    links: [
      { href: "/library", label: "Library", hint: "Every sound, by place and mood" },
      { href: "/mix", label: "Make a mix", hint: "Layer up to four sounds" },
      { href: "/goals/prepare-for-sleep", label: "Sleep", hint: "Sounds for winding down" },
      { href: "/library#tones", label: "Frequencies", hint: "Tones and binaural beds" },
    ],
  },
  {
    title: "Learn",
    links: [
      { href: "/conditions", label: "Research & conditions", hint: "What studies say about sound" },
      { href: "/my", label: "Saved", hint: "Your sounds and history" },
    ],
  },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const navRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close after navigation so focus and context stay predictable.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const current = (href: string) => (pathname === href || pathname.startsWith(href + "/") ? "page" : undefined);

  return (
    <header className="site-header">
      <div className="container bar">
        <Link href="/" className="brand" aria-label="Acoustic Healing, home">
          <LogoMark />
          <span className="brand-word">Acoustic <em>Healing</em></span>
        </Link>
        <nav ref={navRef} className="primary-nav" aria-label="Main">
          <button
            ref={buttonRef}
            type="button"
            className="nav-explore"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
          >
            Explore
            <svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div id={panelId} className="nav-panel" data-open={open} hidden={!open}>
            {GROUPS.map((g) => (
              <div key={g.title} className="nav-group">
                <p className="nav-group-title">{g.title}</p>
                <ul role="list">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} aria-current={current(l.href)} onClick={() => setOpen(false)}>
                        <span className="nav-link-label">{l.label}</span>
                        <span className="nav-link-hint">{l.hint}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <Link className="nav-cta" href="/pricing" aria-current={current("/pricing")}>Pricing</Link>
        </nav>
      </div>
    </header>
  );
}
