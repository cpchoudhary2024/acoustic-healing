import { expect, test } from "@playwright/test";

test("music playlists can seek, skip ±15 s and change track; loops have no timeline", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "headless Firefox has no audio output device");
  await page.goto("/session/wl-night-piano");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const controls = page.getByRole("group", { name: "Track controls" });
  await expect(controls).toContainText("Track 1 of 22");
  await expect(controls).toContainText("Clair de lune · Debussy");

  const seek = page.getByLabel("Position in track");
  await page.getByRole("button", { name: "Forward 15 seconds" }).click();
  await expect(seek).toHaveAttribute("aria-valuetext", /^0:(1[5-9]|2\d) of /);

  await page.getByRole("button", { name: "Next track" }).click();
  await expect(controls).toContainText("Track 2 of 22");
  await page.getByRole("button", { name: "Previous track" }).click();
  await expect(controls).toContainText("Track 1 of 22");
  await expect(page.locator("p[role=status]").first()).toHaveText(/Playing/);

  await page.goto("/session/wl-rain-roof");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator("p[role=status]").first()).toHaveText(/Playing/);
  await expect(page.getByRole("group", { name: "Track controls" })).toHaveCount(0);
});

test("fall-asleep fade can be chosen before or during a session without interrupting playback", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "headless Firefox has no audio output device");
  await page.goto("/session/wl-rain-roof");
  await page.getByRole("button", { name: "Continue to player" }).click();
  const fade = page.getByLabel("Fade as I fall asleep");
  await fade.selectOption("30");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator("p[role=status]").first()).toHaveText(/Playing/);
  await fade.selectOption("0");
  await fade.selectOption("20");
  await expect(page.locator("p[role=status]").first()).toHaveText(/Playing/);
  await expect(fade).toHaveValue("20");
});

test("single music tracks can be moved through too, without track skipping", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "headless Firefox has no audio output device");
  await page.goto("/session/wl-original-velvet-horizon");
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const controls = page.getByRole("group", { name: "Track controls" });
  await expect(controls).toBeVisible();
  await expect(controls.getByRole("button", { name: "Next track" })).toHaveCount(0);
  await expect(controls).not.toContainText("Track 1 of");
  const position = page.getByLabel("Position in track");
  await page.getByRole("button", { name: "Forward 15 seconds" }).click();
  await expect(position).toHaveAttribute("aria-valuetext", /^0:(1[5-9]|2\d) of 10:00$/);
  await page.getByRole("button", { name: "Forward 15 seconds" }).click();
  await expect(position).toHaveAttribute("aria-valuetext", /^0:(3\d|4\d) of 10:00$/);
  await expect(page.locator("p[role=status]").first()).toHaveText(/Playing/);
});
