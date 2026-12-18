import Link from "next/link";
import { QUICK_CALM_ID, findWellness, wellness } from "@/domain/registry";
import { ReturningTile } from "@/components/Returning";
import { EnvironmentCard } from "@/components/EnvironmentCard";
import { HeroCarousel, type HeroSlide } from "@/components/HeroCarousel";
import { sceneForSession } from "@/visuals/scenes";
import { natureMedia } from "@/visuals/media";
import { ResearchPathways } from "@/components/ResearchPathways";
const HERO: HeroSlide[] = [
  { id: "wl-rain-forest-leaves", name: "Rain on forest leaves", scene: "rain", eyebrow: "Tonight's escape", note: "Somewhere quieter." },
  { id: "wl-fireside-rain", name: "Fireside, while it rains", scene: "rain", eyebrow: "Stay in tonight", note: "Warmth inside, weather outside." },
  { id: "wl-ocean-waves", name: "Ocean waves", scene: "ocean", eyebrow: "By the sea", note: "Slow surf, no one else around." },
  { id: "wl-lake-at-night", name: "A lakeside evening", scene: "night", eyebrow: "After dark", note: "Still water and the night chorus." },
  { id: "wl-moonlit-meadow", name: "Moonlit meadow", scene: "meadow", eyebrow: "New", note: "Wind chimes, long grass and a full moon." },
  { id: "wl-forest-stream-birds", name: "A stream through the woods", scene: "stream", eyebrow: "Into the woods", note: "Running water and morning birdsong." },
  { id: "wl-rain-roof", name: "Rain outside", scene: "rain", eyebrow: "Shelter", note: "Rain on the roof, nowhere to be." },
  { id: "wl-original-velvet-horizon", name: "Velvet horizon", scene: "ocean", eyebrow: "Original score", note: "Warm music made for winding down." },
];

const COLLECTIONS = [
  { title: "Music for the evening", href: "/library#music", ids: ["wl-night-piano", "wl-evening-strings", "wl-quiet-classical"] },
  { title: "Frequencies & tones", href: "/library#tones", ids: ["wl-tone-deep-rest", "wl-tone-432", "wl-tone-528", "wl-tone-calm-focus"] },
  { title: "Rain worlds", href: "/library#rain", ids: ["wl-fireside-rain", "wl-rain-forest-leaves", "wl-rain-roof", "wl-forest-storm"] },
  { title: "At the water's edge", href: "/library#ocean", ids: ["wl-gentle-shore", "wl-ocean-dusk", "wl-lake-at-night", "wl-waterfall-valley"] },
  { title: "Into the green", href: "/library#forest", ids: ["wl-deep-forest", "wl-forest-stream-birds", "wl-canopy-breeze", "wl-woodland-birdsong"] },
];
const MOODS = [
  { label: "I need calm now", hint: "Steady rain · 10 min", href: `/session/${QUICK_CALM_ID}?quick=1`, primary: true, art: "forest-rain" },
  { label: "Help me sleep", hint: "Roof rain · 90 min", href: "/session/wl-rain-roof?min=90", art: "roof-rain" },
  { label: "Slow my breathing", hint: "Gentle waves + breathing guide", href: "/session/wl-gentle-shore?min=10&breath=1", art: "ocean" },
  { label: "Quiet my mind", hint: "Forest stream · 30 min", href: "/session/wl-forest-stream-birds?min=30", art: "stream" },
  { label: "Unwind with music", hint: "Night piano · 45 min", href: "/session/wl-night-piano?min=45", art: "night" },
  { label: "Block out noise", hint: "Brown noise · 60 min", href: "/session/wl-brown-noise?min=60", art: "lake" },
];
export default function Home() {
  const names = Object.fromEntries(wellness.map(w => [w.id,w.name]));
  return <div className="escape-dashboard stack">
    <section className="mood-picker" aria-labelledby="mood-h">
      <h2 id="mood-h" className="mood-title">How do you want to feel?</h2>
      <p className="meta m-0">Choose a sound. Press Play when you are ready.</p>
      <ul className="mood-grid" role="list">
        {MOODS.map(m => <li key={m.label}><Link className={`mood-tile mood-art-${m.art}${m.primary ? " mood-tile-primary" : ""}`} href={m.href}><span className="mood-label">{m.label}</span><span className="mood-hint">{m.hint}</span></Link></li>)}
        <ReturningTile names={names} />
      </ul>
      <ul className="trust-strip" role="list" aria-label="What makes these sounds different">
        <li>No ads, ever. Nothing breaks the night</li>
        <li>Every sound mastered to one gentle level</li>
        <li>No loop seams, even after eight hours</li>
        <li>Fades softly as you fall asleep</li>
      </ul>
    </section>
    <HeroCarousel slides={HERO} />
    <ResearchPathways />
    {COLLECTIONS.map(collection => <section key={collection.title} aria-label={collection.title}>
      <div className="collection-heading"><h2>{collection.title}</h2><Link href={collection.href}>See all →</Link></div>
      <div className="environment-grid">{collection.ids.map((id,variant) => {
        const w=findWellness(id); const scene=w && (sceneForSession(id, w.category) ?? (natureMedia(id) ? "forest" : null));
        return w && scene ? <EnvironmentCard key={id} id={id} name={w.name} scene={scene} variant={variant} /> : null;
      })}</div>
    </section>)}
    <p className="meta home-footnote">For general wellness, not medical care. Start quietly and choose what feels comfortable. <Link href="/safety">Safe listening</Link></p>
  </div>;
}
