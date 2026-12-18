import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('find original music from a condition and play, pause and end without autoplay',async({page,browserName})=>{
  test.skip(browserName === "firefox" && !!process.env.CI, "Firefox on Linux CI runners has no audio output device");
 const audio:string[]=[];page.on('request',r=>{if(r.url().includes('/audio/originals/'))audio.push(r.url());});
 await page.goto('/conditions/pain');
 await expect(page.getByRole('heading',{name:'Listen for comfort'})).toBeVisible();
 await page.getByRole('link',{name:'Evening cello',exact:true}).click();
 expect(audio).toHaveLength(0);
 await page.getByRole('button',{name:'Continue to player'}).click();
 await expect(page.locator('p[role=status]').first()).toHaveText(/Ready/);
 await page.getByRole('button',{name:'About'}).click();
 await expect(page.getByRole('link',{name:/Original composition, made for Acoustic Healing/}).last()).toBeVisible();
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await expect(page.locator('p[role=status]').first()).toHaveText(/Playing/);
 expect(audio.some(url=>url.includes('evening-cello'))).toBe(true);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await expect(page.locator('p[role=status]').first()).toHaveText(/Paused/);
 await page.getByRole('button',{name:'Resume',exact:true}).click();
 await expect(page.locator('p[role=status]').first()).toHaveText(/Playing/);
 await page.getByRole('button',{name:'End session'}).click();
 await expect(page.getByRole('heading',{name:'Session ended'})).toBeVisible();
});
test('original score library is accessible and all condition choices are playable',async({page})=>{
 await page.goto('/support-listening');
 await expect(page.getByRole('heading',{name:'A softer place to rest'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Original comfort scores'}).getByRole('link')).toHaveCount(8);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 for(const slug of ['tinnitus','sleep-difficulty','stress-anxiety','pain','sound-sensitivity','parkinson-gait','low-mood','attention','dementia-music']){
  await page.goto('/conditions/'+slug);
  const choices=page.getByRole('region',{name:'Comfort listening choices'}).getByRole('link');
  expect(await choices.count()).toBeGreaterThanOrEqual(3);
  for(const link of await choices.all()){const href=await link.getAttribute('href');expect((await page.request.get(href!)).status()).toBe(200);}
 }
});
