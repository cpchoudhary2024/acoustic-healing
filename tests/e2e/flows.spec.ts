import { expect, test, type Page } from "@playwright/test";

/** Count AudioContext constructions and the <audio>/<video> autoplay attribute. */
async function instrumentAudio(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __audioContexts: number; AudioContext: typeof AudioContext };
    w.__audioContexts = 0;
    const Orig = w.AudioContext;
    w.AudioContext = class extends Orig {
      constructor(opts?: AudioContextOptions) {
        super(opts);
        w.__audioContexts++;
      }
    };
  });
}

test("no page creates audio or autoplays on load", async ({ page }) => {
  await instrumentAudio(page);
  for (const route of ["/", "/find", "/sounds/white-noise", "/lab", "/lab/eng-brown-noise"]) {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => (window as unknown as { __audioContexts: number }).__audioContexts), route).toBe(0);
    expect(await page.locator("audio[autoplay], video[autoplay]").count()).toBe(0);
  }
});

test("keyboard user reaches a topic result in two decisions and focus follows each step", async ({ page }) => {
  await page.goto("/find");
  await page.getByRole("button", { name: "A condition or symptom" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Which condition or symptom?" })).toBeFocused();
  await page.getByRole("button", { name: "Tinnitus" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Tinnitus" })).toBeFocused();
  await expect(page.getByText("No sessions are published for this yet.")).toBeVisible();
});

test("topic pages show evidence status, boundaries and care guidance, and no player", async ({ page }) => {
  await page.goto("/conditions/tinnitus");
  await expect(page.getByRole("heading", { name: "How strong is the evidence?" })).toBeVisible();
  await expect(page.getByText(/studies are in review/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Using sound well" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "When to talk to a professional" })).toBeVisible();
  await expect(page.getByRole("button", { name: /play/i })).toHaveCount(0);
});

test("unpublished protocol URLs return 404", async ({ page }) => {
  const res = await page.goto("/session/anything");
  expect(res?.status()).toBe(404);
});

test("the skip link moves focus to main content", async ({ page, browserName }) => {
  await page.goto("/");
  // Safari's Tab skips links unless the user enables "Press Tab to highlight each item"; Option+Tab always reaches them.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test.describe("engineering player", () => {
  test("prepare does not start sound; play, pause, resume and stop follow the state machine", async ({ page, browserName }) => {
    // Headless Firefox has no audio output device, so its audio clock never runs; covered by the "never stuck" test instead.
  test.skip(browserName === "firefox", "headless Firefox has no audio output device");
    await instrumentAudio(page);
    await page.goto("/lab/eng-pink-noise");
    await page.getByRole("button", { name: "Continue to player" }).click();
    const play = page.getByRole("button", { name: "Play", exact: true });
    await expect(play).toBeVisible();
    // Context exists but is suspended until the user presses Play.
    expect(await page.evaluate(() => (window as unknown as { __audioContexts: number }).__audioContexts)).toBe(1);
    await expect(page.getByRole("status")).toHaveText(/Ready/);

    await play.click();
    await expect(page.getByRole("status")).toHaveText("Playing.");
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByRole("status")).toHaveText("Paused.");
    await page.getByRole("button", { name: "Resume" }).click();
    await expect(page.getByRole("status")).toHaveText("Playing.");
    await page.getByRole("button", { name: "End session" }).click();
    await expect(page.getByRole("heading", { name: "Session ended" })).toBeVisible({ timeout: 15_000 });
  });

  test("'too loud' stops quickly and lowers the next starting level", async ({ page, browserName }) => {
    // Headless Firefox has no audio output device, so its audio clock never runs; covered by the "never stuck" test instead.
  test.skip(browserName === "firefox", "headless Firefox has no audio output device");
    await page.goto("/lab/eng-white-noise");
    await page.getByRole("button", { name: "Continue to player" }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Playing.");
    const t0 = Date.now();
    await page.getByRole("button", { name: /Too loud or uncomfortable/ }).click();
    await expect(page.getByRole("heading", { name: "Session ended" })).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(2000);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("ah.prefs.v1") ?? "{}"));
    expect(stored.defaultVolume).toBe(30);
  });

  test("volume slider never claims decibels at the ear", async ({ page }) => {
    await page.goto("/lab/eng-white-noise");
    await page.getByRole("button", { name: "Continue to player" }).click();
    const slider = page.getByRole("slider", { name: "Relative volume" });
    await expect(slider).toHaveAttribute("aria-valuetext", "40 out of 100");
    await expect(page.locator("body")).not.toContainText(/dB SPL:|\d+\s?dB\b(?! per)/);
  });
});

test("the player is never left stuck: after Play it is either playing or shows a safe error", async ({ page }) => {
  await page.goto("/session/wl-pink-noise");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const playing = page.locator("p[role=status]").first().filter({ hasText: "Playing." });
  const safeError = page.getByRole("alert").filter({ hasText: /nothing is playing|stopped the sound/ });
  await expect(playing.or(safeError)).toBeVisible({ timeout: 6000 });
});
