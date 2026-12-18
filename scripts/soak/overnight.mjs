// Overnight soak: plays real sessions in muted headless browsers for HOURS and logs, every minute,
// player status, audio-clock progress, media-element state, JS heap and any page error.
// Usage: node scripts/soak/overnight.mjs [hours=8] [baseUrl=http://localhost:3100] > soak.jsonl
// It is not a substitute for a real phone/TV/Bluetooth test: it proves the web app itself keeps
// playing (no stalls, crashes, leaks, stuck states) for the full night.
import { chromium, webkit } from "@playwright/test";
const hours = Number(process.argv[2] ?? 8), base = process.argv[3] ?? "http://localhost:3100";
const SESSIONS = ["wl-rain-roof", "wl-night-piano", "wl-tone-deep-rest", "wl-brown-noise"];
const log = (o) => console.log(JSON.stringify({ t: new Date().toISOString(), ...o }));

async function start(browser, engine, id) {
  const page = await browser.newPage();
  // The engine creates detached <audio> elements; record each one so the probe can read real playback.
  await page.addInitScript(() => {
    const seen = (window.__soakMedia = []);
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...a) { if (!seen.includes(this)) seen.push(this); return origPlay.apply(this, a); };
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  await page.goto(`${base}/session/${id}`);
  const cont = page.getByRole("radio", { name: "Until you stop it" });
  if (await cont.count()) await cont.check();
  else { const r = page.getByRole("radio", { name: /minutes|hours?/ }); await r.last().check(); }
  const mode = await page.locator("input[type=radio]:checked").first().evaluate((e) => e.closest("label")?.textContent?.trim() ?? e.value);
  await page.getByRole("button", { name: "Continue to player" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  log({ engine, id, event: "started", mode });
  return { page, errors, engine, id, restarts: 0 };
}

// WebKit cannot be muted from the command line and plays through the speakers, so it is opt-in.
const withWebkit = process.env.SOAK_WEBKIT === "1";
const browsers = { chromium: await chromium.launch({ args: ["--mute-audio"] }), ...(withWebkit ? { webkit: await webkit.launch() } : {}) };
const runs = [];
for (const id of SESSIONS) runs.push(await start(browsers.chromium, "chromium", id));
if (browsers.webkit) runs.push(await start(browsers.webkit, "webkit", "wl-rain-roof"));

const end = Date.now() + hours * 3600e3;
const last = new Map();
while (Date.now() < end) {
  await new Promise((r) => setTimeout(r, 60e3));
  for (const run of runs) {
    try {
      const s = await run.page.evaluate(() => {
        const media = (window.__soakMedia ?? []).filter((m) => m.tagName === "AUDIO" && !m.paused);
        return {
          status: document.querySelector("p[role=status]")?.textContent?.trim() ?? null,
          media: media.map((m) => ({ t: Math.round(m.currentTime), paused: m.paused, src: (m.currentSrc || "").split("/").pop(), err: m.error?.code ?? null, ready: m.readyState })),
          heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
          domNodes: document.getElementsByTagName("*").length,
        };
      });
      const key = `${run.engine}:${run.id}`;
      const sig = JSON.stringify(s.media.map((m) => [m.src, m.t]));
      const stalled = /Playing/.test(s.status ?? "") && s.media.length > 0 && last.get(key) === sig;
      last.set(key, sig);
      log({ engine: run.engine, id: run.id, ...s, stalled, errors: run.errors.splice(0) });
    } catch (e) { log({ engine: run.engine, id: run.id, event: "probe-failed", error: String(e).slice(0, 300) }); }
  }
}
log({ event: "done", hours });
for (const b of Object.values(browsers)) await b.close();
