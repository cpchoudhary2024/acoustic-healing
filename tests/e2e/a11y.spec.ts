import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const ROUTES = [
  "/", "/library", "/find", "/find?path=condition", "/conditions", "/conditions/tinnitus", "/goals", "/goals/mask-noise",
  "/sounds", "/sounds/pink-noise", "/evidence", "/learn", "/safety", "/accessibility", "/settings", "/my",
  "/about/methodology", "/about/what-we-dont-know", "/legal/privacy", "/legal/terms", "/lab", "/lab/eng-pink-noise",
  "/session/wl-calm-rain", "/session/wl-steady-cover", "/welcome", "/offline", "/find?path=goal",
];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    for (const route of ROUTES) {
      test(`${route} has no WCAG A/AA violations`, async ({ page }) => {
        await page.goto(route);
        const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  });
}

test("rest mode and low-stimulation mode stay accessible", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Rest mode: very dim, for dark rooms").check();
  await page.getByLabel("Remove decorative backgrounds and all animation").check();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-rest", "true");
  await expect(page.locator("html")).toHaveAttribute("data-low-stim", "true");
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations).toEqual([]);
});

test("content reflows at 320 CSS px without horizontal scrolling (SC 1.4.10)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of ["/", "/find?path=goal", "/conditions/tinnitus", "/lab/eng-white-noise", "/settings"]) {
    await page.goto(route);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, route).toBeLessThanOrEqual(0);
  }
});

test("active player state has no WCAG violations", async ({ page, browserName }) => {
  test.skip(browserName === "firefox" && !!process.env.CI, "Firefox on Linux CI runners has no audio output device");
  await page.goto("/session/wl-mountain-stream");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("status").first()).toHaveText(/Playing/);
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations).toEqual([]);
  await page.getByRole("button", { name: "End session" }).click();
});
