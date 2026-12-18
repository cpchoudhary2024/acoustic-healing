/**
 * Design tokens: single source of truth.
 * Emitted as CSS custom properties by `tokensCss()`; contrast pairs are verified
 * in tests/unit/tokens.test.ts. Color is for hierarchy, readability and mood (HX).
 * It is never presented as therapeutic.
 */

export type ColorToken =
  | "canvas"
  | "surface"
  | "surfaceRest"
  | "text"
  | "textMuted"
  | "accent"
  | "accentHover"
  | "onAccent"
  | "accentSoft"
  | "border"
  | "borderControl"
  | "focus"
  | "evidenceStrong"
  | "evidenceModerate"
  | "evidenceEmerging"
  | "evidenceExperimental"
  | "wellness"
  | "warning"
  | "danger";

export type Scheme = "light" | "dark" | "rest";

export const colors: Record<Scheme, Record<ColorToken, string>> = {
  light: {
    canvas: "#f5f7f6",
    surface: "#ffffff",
    surfaceRest: "#ecf1ef",
    text: "#1b2427",
    textMuted: "#4a5659",
    accent: "#2a6560",
    accentHover: "#1f4f4b",
    onAccent: "#ffffff",
    accentSoft: "#e1eeec",
    border: "#d6dddb",
    borderControl: "#76837f",
    focus: "#1d5fa3",
    evidenceStrong: "#2b6440",
    evidenceModerate: "#34587f",
    evidenceEmerging: "#7a5412",
    evidenceExperimental: "#6a4787",
    wellness: "#48595c",
    warning: "#8a4508",
    danger: "#a0272b",
  },
  dark: {
    canvas: "#0b1010",
    surface: "#172023",
    surfaceRest: "#1d282b",
    text: "#e5ecea",
    textMuted: "#a9b7b4",
    accent: "#83c7be",
    accentHover: "#a5dad3",
    onAccent: "#0b1113",
    accentSoft: "#1f3431",
    border: "#2c393c",
    borderControl: "#7d8d8a",
    focus: "#9ccbff",
    evidenceStrong: "#8fd3a4",
    evidenceModerate: "#9dbfe8",
    evidenceEmerging: "#e3c07e",
    evidenceExperimental: "#cdb0e8",
    wellness: "#b4c3c1",
    warning: "#f0b27a",
    danger: "#f4a3a3",
  },
  /** Rest Mode: lowest luminance for dim rooms, contrast still AA. */
  rest: {
    canvas: "#07090a",
    surface: "#0d1213",
    surfaceRest: "#111718",
    text: "#c6d0ce",
    textMuted: "#909d9a",
    accent: "#6fa9a1",
    accentHover: "#8cc0b8",
    onAccent: "#07090a",
    accentSoft: "#14211f",
    border: "#1d2729",
    borderControl: "#66736f",
    focus: "#86b4e6",
    evidenceStrong: "#7fbb91",
    evidenceModerate: "#8ba9cf",
    evidenceEmerging: "#c9aa6e",
    evidenceExperimental: "#b59dcd",
    wellness: "#9dabaa",
    warning: "#d69d6c",
    danger: "#db9292",
  },
};

export const space = { 1: "0.25rem", 2: "0.5rem", 3: "0.75rem", 4: "1rem", 5: "1.5rem", 6: "2rem", 7: "3rem", 8: "4rem" } as const;
export const radius = { sm: "6px", md: "12px", lg: "20px", pill: "999px" } as const;
export const motion = { fast: "140ms", base: "200ms", ease: "cubic-bezier(0.2, 0, 0, 1)" } as const;
/** WCAG 2.2 SC 2.5.8 minimum is 24px; product target for primary controls is 44–48px. */
export const target = { min: "24px", primary: "48px" } as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

function block(scheme: Scheme): string {
  return Object.entries(colors[scheme])
    .map(([k, v]) => `--c-${kebab(k)}:${v};`)
    .join("");
}

export function tokensCss(): string {
  const statics = [
    ...Object.entries(space).map(([k, v]) => `--space-${k}:${v};`),
    ...Object.entries(radius).map(([k, v]) => `--radius-${k}:${v};`),
    `--motion-fast:${motion.fast};--motion-base:${motion.base};--ease:${motion.ease};`,
    `--target-min:${target.min};--target-primary:${target.primary};`,
  ].join("");
  return [
    `:root{${statics}${block("dark")}color-scheme:dark;}`,
    `@media (prefers-color-scheme: light){:root[data-theme="system"]{${block("light")}color-scheme:light;}}`
    ,`:root[data-theme="light"]{${block("light")}color-scheme:light;}`,
    `:root[data-theme="dark"]{${block("dark")}color-scheme:dark;}`,
    `:root[data-rest="true"]{${block("rest")}color-scheme:dark;}`,
  ].join("\n");
}

// --- WCAG 2.x contrast ---
function channel(c: number) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}
