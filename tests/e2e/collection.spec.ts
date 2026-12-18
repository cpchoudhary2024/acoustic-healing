import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** Seed only this isolated browser context's local database; no service or account. */
test("collection stays private, accessible and usable on desktop and mobile", async ({ page }, testInfo) => {
  const errors: string[] = [];
  const mediaRequests: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", request => { if (/\.(m4a|webm|mp4)(\?|$)/.test(request.url())) mediaRequests.push(request.url()); });
  await page.goto("/my");
  await expect(page.getByRole("heading", { name: "A little space for your favorites." })).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("acoustic-healing-local", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["favorites", "history"], "readwrite");
      ["wl-rain-forest-leaves", "wl-gentle-shore", "wl-night-piano"].forEach((sessionId, i) => {
        tx.objectStore("favorites").put({ sessionId, savedAt: Date.now() - i * 1000 });
        tx.objectStore("history").put({ id: `collection-${i}`, sessionId, startedAt: Date.now() - i * 60000, plannedSec: 1800, listenedSec: 300, endReason: i === 1 ? "discomfort" : "user-stop" });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByRole("button", { name: "Remove Night piano from saved sounds" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Listen again to Gentle shoreline" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Listen again to Night piano" })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: testInfo.outputPath("collection-desktop.png"), fullPage: true });
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("collection-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await expect(page.getByRole("button", { name: "Remove Night piano from saved sounds" })).toBeVisible();
  await page.getByRole("button", { name: "Remove Night piano from saved sounds" }).click();
  await expect(page.getByRole("heading", { name: "Saved sounds" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Remove Night piano from saved sounds" })).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByRole("button", { name: "Remove Night piano from saved sounds" })).toHaveCount(0);
  expect(mediaRequests).toEqual([]);
  expect(errors).toEqual([]);
});
