import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("recorded blend starts only on Play, streams both layers and supports mixing and pause", async ({ page, browserName }) => {
  test.skip(browserName === "firefox" && !!process.env.CI, "Firefox on Linux CI runners has no audio output device");
  const requests:string[]=[];
  page.on("request",r=>{ if(r.url().includes('/audio/')) requests.push(r.url()); });
  await page.goto('/session/wl-fireside-rain');
  expect(requests).toHaveLength(0);
  await page.getByRole('button',{name:'Continue to player'}).click();
  await expect(page.locator('p[role=status]').first()).toHaveText(/Ready/);
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await expect(page.locator('p[role=status]').first()).toHaveText(/Playing/);
  await page.getByRole('button',{name:'Sound & display'}).click();
  await expect(page.getByRole('slider',{name:'Fire crackles'})).toBeVisible();
  await page.getByRole('slider',{name:'Rain outside'}).fill('0.5');
  expect(requests.some(r=>r.includes('fireplace-crackle'))).toBe(true);
  expect(requests.some(r=>r.includes('heavy-rain-roof'))).toBe(true);
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await expect(page.locator('p[role=status]').first()).toHaveText(/Paused/);
  await page.getByRole('button',{name:'Resume',exact:true}).click();
  await expect(page.locator('p[role=status]').first()).toHaveText(/Playing/);
  await page.getByRole('button',{name:'End session'}).click();
  await expect(page.getByRole('heading',{name:'Session ended'})).toBeVisible();
});
test("medical concepts have clear readiness and accessible links", async ({page})=>{
 await page.goto('/support');
 await expect(page.getByRole('heading',{name:'Sound, with a clear purpose.'})).toBeVisible();
 await expect(page.getByText('Protocol review pending',{exact:true})).toHaveCount(4);
 for(const link of await page.locator('main a[href^="/"]').all()) {
   const href=await link.getAttribute('href'); const response=await page.request.get(href!); expect(response.status(),href!).toBe(200);
 }
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});
