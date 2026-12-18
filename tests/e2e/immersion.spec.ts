import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("dashboard leads with environments and keeps science optional", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rain on forest leaves" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Rain worlds" })).toBeVisible();
  await expect(page.getByText("These environments are for general wellness.", { exact: false })).toBeHidden();
  expect(await page.locator("audio,video[autoplay],video[src]").count()).toBe(0);
  await page.getByRole("link", { name: /Tonight's escape/ }).click();
  await expect(page.getByRole("button", { name: "Continue to player" })).toBeVisible();
});

test("shared mixer, immersive controls and reduced motion work", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "Headless Firefox has no audio output device");
  await page.goto("/lab/environment/surf");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".immersive-session")).toBeVisible();
  await page.getByRole("button", { name: "Sound & display" }).click();
  await expect(page.getByRole("slider", { name: "Breaking waves" })).toBeVisible();
  await page.getByLabel("Visual quality").selectOption("reduced");
  await page.getByRole("button", { name: /^Hide player/ }).click();
  await expect(page.locator(".immersive-controls")).toHaveAttribute("inert", "");
  await page.getByRole("button", { name: "Show controls", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("heading", { name: "Session ended" })).toBeVisible({ timeout: 20000 });
  await expect(page.locator(".immersive-session")).toHaveCount(0);
});


test("real footage requires an explicit preview and remains silent", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  const hero=page.getByRole("link",{name:/Tonight's escape/});
  await expect(hero.locator("img")).toHaveAttribute("src","/visuals/leaves.jpg");
  await hero.focus();
  await expect(hero.locator("video").first()).not.toHaveAttribute("src");
  await hero.hover();
  await expect(hero.locator("video").first()).not.toHaveAttribute("src");
  const accessibility = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(accessibility.violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }))).toEqual([]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: testInfo.outputPath("discovery-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("discovery-mobile.png") });
  await page.setViewportSize({ width: 1440, height: 1000 });
  const preview = hero.locator("..").getByRole("button", { name: "Preview scene for Rain on forest leaves" });
  await preview.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(preview).toHaveAttribute("aria-pressed", "true");
  await expect(hero.locator("video").first()).toHaveAttribute("src",/leaves\.mp4/);
  expect(await hero.locator("video").first().evaluate((el: HTMLVideoElement) => el.muted)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(preview).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => hero.locator("video").first().evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
  await preview.click();
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect.poll(() => hero.locator("video").first().evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
});

test("pointer inactivity hides controls and movement brings them back", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "Headless Firefox has no audio output device");
  await page.goto("/session/wl-rain-forest-leaves");
  await page.getByRole("button",{name:"Continue to player"}).click();
  await page.getByRole("button",{name:"Play",exact:true}).click();
  await expect(page.locator(".immersive-controls")).toHaveAttribute("inert","",{timeout:9000});
  await page.mouse.move(40,40);
  await expect(page.locator(".immersive-controls")).not.toHaveAttribute("inert");
});
