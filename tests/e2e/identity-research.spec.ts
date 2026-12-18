import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const creator = "Chandra Prakash Choudhary";

test("research is discoverable and creator credit leads to an honest project page", async ({ page }) => {
  const media: string[] = [];
  page.on("request", request => { if (/\.(m4a|webm|mp4)(\?|$)/.test(request.url())) media.push(request.url()); });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main", exact: true });
  await nav.getByRole("button", { name: "Explore" }).click();
  await expect(nav.getByRole("link", { name: /Research & conditions/ })).toHaveAttribute("href", "/conditions");
  await page.keyboard.press("Escape");
  await expect(nav.getByRole("button", { name: "Explore" })).toHaveAttribute("aria-expanded", "false");
  await expect(nav.getByRole("button", { name: "Explore" })).toBeFocused();
  const pathways = page.getByRole("region", { name: "When something feels harder" });
  await expect(pathways.getByRole("link", { name: /Stress and anxiety symptoms/ })).toHaveAttribute("href", "/conditions/stress-anxiety");
  await pathways.getByRole("link", { name: /Stress and anxiety symptoms/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stress and anxiety symptoms" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How strong is the evidence?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toHaveCount(0);
  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: `Created by ${creator}` }).click();
  await expect(page.getByRole("heading", { name: creator })).toBeVisible();
  await expect(page.getByText("No treatment protocol is available.", { exact: false }).first()).toBeVisible();
  await expect(page.locator('meta[name="creator"]')).toHaveAttribute("content", creator);
  expect(media).toEqual([]);
});

test("footer and about page remain accessible and reflow without promotional credentials", async ({ page }, testInfo) => {
  for (const route of ["/about", "/conditions", "/evidence"]) {
    await page.goto(route);
    for (const theme of ["dark", "light"]) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      // Link colours fade over ~200 ms; scanning mid-fade measures a colour no one sees at rest.
      await page.waitForTimeout(400);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(results.violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), `${route} ${theme}`).toEqual([]);
    }
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), route).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await page.goto("/about");
  await page.screenshot({ path: testInfo.outputPath("about-desktop.png"), fullPage: true });
  await page.getByRole("contentinfo").screenshot({ path: testInfo.outputPath("footer-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("about-mobile.png"), fullPage: true });
});
