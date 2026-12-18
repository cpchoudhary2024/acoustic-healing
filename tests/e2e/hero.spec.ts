import { expect, test } from "@playwright/test";

test("home hero rotates featured environments and can be paused", async ({ page }) => {
  await page.goto("/");
  const carousel = page.getByRole("region", { name: "Featured environments" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rain on forest leaves");
  await page.mouse.move(0, 0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fireside, while it rains", { timeout: 10_000 });
  await carousel.getByRole("button", { name: "Pause slideshow" }).click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(7_000);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fireside, while it rains");
  await carousel.getByRole("button", { name: "Next scene" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ocean waves");
  await carousel.getByRole("button", { name: "Previous scene" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fireside, while it rains");
  await carousel.getByRole("button", { name: "Show Ocean waves" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ocean waves");
  await expect(page.getByRole("link", { name: /By the sea/ })).toHaveAttribute("href", "/session/wl-ocean-waves");
});

test("hero fades more slowly with reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForTimeout(4_000);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rain on forest leaves");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fireside, while it rains", { timeout: 5_000 });
  await context.close();
});
