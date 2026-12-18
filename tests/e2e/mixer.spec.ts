import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("mixer", () => {
  test("build, play, adjust live, save and restore a mix", async ({ page, browserName }) => {
    test.skip(browserName === "firefox", "headless Firefox has no audio output device");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/mix");
    await expect(page.getByRole("heading", { level: 1, name: "Make your own mix" })).toBeVisible();
    await expect(page).toHaveURL(/m=wl-rain-roof/);

    await page.getByRole("button", { name: "Woodland birdsong", exact: true }).click();
    await expect(page.getByRole("button", { name: "Woodland birdsong", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("slider", { name: /Woodland birdsong/ })).toBeVisible();

    await page.getByRole("button", { name: "Continue to player" }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: /^Playing/ })).toBeVisible({ timeout: 15000 });

    const level = page.getByRole("slider", { name: /Woodland birdsong/ });
    await level.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("status").filter({ hasText: /^Playing/ })).toBeVisible();

    await page.getByRole("button", { name: "Save mix" }).click();
    await expect(page.getByText(/^Saved “/)).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your mixes" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Woodland birdsong", exact: true, pressed: true })).toBeVisible();
    expect(errors).toEqual([]);

    await page.evaluate(() => window.scrollTo(0, 0)); // WebKit restores scroll on reload, leaving a chip under the sticky header
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
  });

  test("a shared link opens the same mix and ignores junk", async ({ page }) => {
    await page.goto("/mix?m=wl-ocean-waves:0.3,not-a-sound:1,wl-fireplace:0.7");
    await expect(page.getByRole("button", { name: "Ocean waves", exact: true, pressed: true })).toBeVisible();
    await expect(page.getByRole("slider", { name: /Ocean waves/ })).toHaveValue("0.3");
    await expect(page).toHaveURL(/m=wl-ocean-waves%3A0\.3%2Cwl-fireplace%3A0\.7$/);
  });
});
