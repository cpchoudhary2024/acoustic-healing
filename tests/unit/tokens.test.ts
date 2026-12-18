import { describe, expect, it } from "vitest";
import { colors, contrast, type ColorToken, type Scheme } from "@/design/tokens";

const backgrounds: ColorToken[] = ["canvas", "surface", "surfaceRest"];
const textTokens: ColorToken[] = [
  "text",
  "textMuted",
  "accent",
  "evidenceStrong",
  "evidenceModerate",
  "evidenceEmerging",
  "evidenceExperimental",
  "wellness",
  "warning",
  "danger",
];

describe.each(["light", "dark", "rest"] as Scheme[])("%s scheme contrast (WCAG 2.2 AA)", (scheme) => {
  const c = colors[scheme];

  it.each(textTokens.flatMap((t) => backgrounds.map((b) => [t, b] as const)))("%s on %s ≥ 4.5:1 (SC 1.4.3)", (fg, bg) => {
    expect(contrast(c[fg], c[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it("text on accent-soft ≥ 4.5:1", () => {
    expect(contrast(c.text, c.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it("button label on accent and accent-hover ≥ 4.5:1", () => {
    expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.onAccent, c.accentHover)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(backgrounds)("focus ring and control borders ≥ 3:1 on %s (SC 1.4.11, 2.4.13)", (bg) => {
    expect(contrast(c.focus, c[bg])).toBeGreaterThanOrEqual(3);
    expect(contrast(c.borderControl, c[bg])).toBeGreaterThanOrEqual(3);
  });
});

it("rest mode is darker than dark mode", async () => {
  const { luminance } = await import("@/design/tokens");
  expect(luminance(colors.rest.canvas)).toBeLessThan(luminance(colors.dark.canvas));
  expect(luminance(colors.rest.text)).toBeLessThan(luminance(colors.dark.text));
});
