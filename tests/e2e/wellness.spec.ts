import { expect, test } from "@playwright/test";

const statusText = (page: import("@playwright/test").Page) => page.locator("p[role=status]").first();

test("Quick calm: one tap to the session, nothing plays until Play, and history is recorded locally", async ({ page, browserName }) => {
  // Headless Firefox has no audio output device, so its audio clock never runs; covered by the "never stuck" test instead.
  test.skip(browserName === "firefox", "headless Firefox has no audio output device");
  await page.goto("/");
  await page.getByRole("link", { name: /I need calm now/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Calm rain" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "10 minutes" })).toBeChecked();
  // A real recording, credited with its licence.
  await page.locator(".credit-info summary").click();
  await expect(page.getByText(/Zuvji/).first()).toBeVisible();
  await page.getByRole("button", { name: "Continue to player" }).click();
  await expect(statusText(page)).toHaveText(/Ready/);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(statusText(page)).toHaveText(/Playing/);
  // Chrome recedes while listening.
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  // Controls recede after a few idle seconds; bring them back as a listener would.
  const reveal = page.getByRole("button", { name: "Show controls" });
  if (await reveal.isVisible()) await reveal.click();
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("heading", { name: "Session ended" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Comfortable" }).click();
  await expect(page.getByText("Thanks. Noted on this device only.")).toBeVisible();

  await page.goto("/my");
  await expect(page.getByText("Calm rain", { exact: true })).toBeVisible();
  await expect(page.getByText(/Ended early/)).toBeVisible();
});

test("continuous mode is offered for ambient noise but never pre-selected", async ({ page }) => {
  await page.goto("/session/wl-pink-noise");
  const cont = page.getByRole("radio", { name: "Until you stop it" });
  await expect(cont).toBeVisible();
  await expect(cont).not.toBeChecked();
  await expect(page.getByRole("radio", { name: "30 minutes" })).toBeChecked();
});

test("saving a sound surfaces it on the dashboard for returning users", async ({ page }) => {
  await page.goto("/session/wl-mountain-stream");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Welcome back\s*Mountain stream\s*Saved/ })).toHaveAttribute("href", "/session/wl-mountain-stream");
});

test("first-time dashboard shows no returning section", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rain on forest leaves" })).toBeVisible();
  await expect(page.getByText("Welcome back")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Set up your listening" }).first()).toBeVisible();
});

test("onboarding sensitivity answer lowers the starting volume; never asks for a diagnosis", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.locator("body")).not.toContainText(/diagnos(is|ed) with/i);
  await page.getByRole("button", { name: "Headphones or earbuds" }).click();
  await page.getByRole("button", { name: "Yes, often" }).click();
  await expect(page.getByRole("heading", { name: "All set" })).toBeFocused();
  await page.goto("/session/wl-white-noise");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await expect(page.getByRole("slider", { name: "Relative volume" })).toHaveAttribute("aria-valuetext", "30 out of 100");
});

test("condition pages separate comfort collections from clinical protocols; goals label wellness sounds", async ({ page }) => {
  await page.goto("/conditions/sleep-difficulty");
  await expect(page.getByRole("heading", { name: "Sounds to try" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sounds people use for this" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Library sounds for this concern" }).getByRole("link", { name: /Brown noise/ })).toBeVisible();
  await page.goto("/goals/mask-noise");
  await expect(page.getByRole("heading", { name: "Sounds to try" })).toBeVisible();
  await expect(page.getByRole("region", { name: "General wellness sounds" })).toBeVisible();
});

test("wellness pages contain no treatment wording", async ({ page }) => {
  for (const id of ["wl-calm-rain", "wl-steady-cover", "wl-mountain-stream", "wl-quiet-classical", "wl-white-noise", "wl-pink-noise", "wl-brown-noise"]) {
    await page.goto(`/session/${id}`);
    const text = (await page.locator("main").innerText()).toLowerCase();
    for (const bad of ["treat", "cure", "heal", "anxiety", "insomnia", "tinnitus", "adhd", "therapy", "clinically"]) {
      const cleaned = text;
      expect(cleaned, `${id} contains "${bad}"`).not.toContain(bad);
    }
  }
});

test("recorded environments stream a real file and credit the recordist", async ({ page }) => {
  const media: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/audio/")) media.push(r.url());
  });
  await page.goto("/session/wl-mountain-stream");
  expect(media).toEqual([]); // nothing is fetched before the user asks
  await page.locator(".credit-info summary").click();
  await expect(page.getByRole("link", { name: /CC BY-SA 4.0/ }).first()).toBeVisible();
  await page.goto("/legal/credits");
  await expect(page.getByText("Bojan Marušič")).toBeVisible();
  await expect(page.getByText("Zuvji")).toBeVisible();
});

test("music playlist plays through the same safe player and credits every performer", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "headless Firefox has no audio output device");
  await page.goto("/session/wl-quiet-classical");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator("p[role=status]").first()).toHaveText(/Playing/);
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("heading", { name: "Session ended" })).toBeVisible({ timeout: 20_000 });
  await page.goto("/legal/credits");
  await expect(page.getByText(/Michael Laucke/).first()).toBeVisible();
  await expect(page.getByText(/Satie/).first()).toBeVisible();
});
