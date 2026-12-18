import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/find?path=goal", "/session/wl-calm-rain", "/settings", "/my", "/lab/eng-white-noise", "/conditions/tinnitus", "/welcome"];

test("CSP uses a per-request nonce and never allows inline script or style", async ({ request }) => {
  const a = (await request.get("/")).headers()["content-security-policy"] ?? "";
  const b = (await request.get("/")).headers()["content-security-policy"] ?? "";
  expect(a).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(a).not.toContain("unsafe-inline");
  expect(a).not.toContain("unsafe-eval"); // production build
  expect(a).toContain("style-src-attr 'none'");
  expect(a).toContain("object-src 'none'");
  expect(a).toContain("frame-ancestors 'none'");
  expect(a).not.toBe(b); // nonce changes every request
});

test("security headers are present", async ({ request }) => {
  const h = (await request.get("/")).headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("no-referrer");
  expect(h["permissions-policy"]).toContain("microphone=()");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("no CSP violations while browsing and playing", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  for (const r of ROUTES) {
    await page.goto(r);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp), r).toEqual([]);
  }
  await page.goto("/session/wl-mountain-stream");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "End session" }).click();
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
});

test("no third-party requests are made", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost:3100")) external.push(r.url());
  });
  for (const r of ROUTES) await page.goto(r);
  expect(external.filter((u) => !u.startsWith("data:"))).toEqual([]);
});

test("service worker registers and the offline page is served when the network drops", async ({ page, context, browserName }) => {
  // Playwright's offline emulation only intercepts service-worker traffic reliably in Chromium.
  // Safari and Firefox offline behaviour is verified on real devices.
  test.skip(browserName !== "chromium", "offline + service worker emulation is Chromium-only in Playwright");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled
  await page.goto("/session/wl-pink-noise"); // cached via network-first
  await context.setOffline(true);
  await page.goto("/session/wl-pink-noise");
  await expect(page.getByRole("heading", { level: 1, name: "Pink noise" })).toBeVisible();
  await expect(page.getByText(/You.re offline/).first()).toBeVisible();
  await page.goto("/legal/terms");
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await context.setOffline(false);
});
