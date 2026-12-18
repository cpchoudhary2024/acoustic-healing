import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // Six engine profiles; unbounded workers starve the audio renderer and time out.
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100", reuseExistingServer: !process.env.CI, timeout: 120_000 },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--mute-audio"] } } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"], launchOptions: { args: ["--mute-audio"] } } },
    // Engine coverage only: emulation does not reproduce real iOS audio sessions, lock screen or Bluetooth.
    { name: "desktop-webkit", use: { ...devices["Desktop Safari"] } },
    { name: "iphone-webkit", use: { ...devices["iPhone 15"] } },
    { name: "ipad-webkit", use: { ...devices["iPad (gen 7)"] } },
    { name: "desktop-firefox", use: { ...devices["Desktop Firefox"] } },
  ],
});
