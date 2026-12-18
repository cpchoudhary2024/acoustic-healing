import {expect,test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('creator videos load only after a click, never autoplay, switch singly and stop',async({page})=>{
 const external:string[]=[];
 page.on('request',r=>{if(!r.url().startsWith('http://localhost:3100'))external.push(r.url());});
 // Provider playback is external. Stub its document to verify app lifecycle deterministically.
 await page.route('https://www.youtube-nocookie.com/embed/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><button>Provider play button</button></body></html>'}));
 await page.goto('/support-listening');
 expect(external).toEqual([]);await expect(page.locator('iframe')).toHaveCount(0);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 await page.getByText('Longer videos from independent creators',{exact:true}).click();
 await page.getByRole('button',{name:'Load video: Your sleep-music reference',exact:true}).click();
 await expect(page.locator('iframe')).toHaveCount(1);
 await expect(page.locator('iframe')).toHaveAttribute('src',/13JALR8h0Yg\?autoplay=0/);
 await expect(page.locator('iframe')).toHaveAttribute('referrerpolicy','strict-origin-when-cross-origin');
 await page.getByRole('button',{name:'Load video: Your ambient focus reference',exact:true}).click();
 await expect(page.locator('iframe')).toHaveCount(1);
 await expect(page.locator('iframe')).toHaveAttribute('src',/RG2IK8oRZNA\?autoplay=0/);
 await page.getByRole('button',{name:'Close video & stop',exact:true}).click();
 await expect(page.locator('iframe')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Load video: Your ambient focus reference',exact:true})).toBeFocused();
});
test('condition pages expose the supplied YouTube references and restrict frame origins',async({page,request})=>{
 await page.route('https://www.youtube-nocookie.com/embed/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body>Provider</body></html>'}));
 await page.goto('/conditions/attention');
 await page.getByText('Try longer YouTube music',{exact:true}).click();
 await expect(page.getByRole('button',{name:'Load video: Your sleep-music reference',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Load video: Your ambient focus reference',exact:true})).toBeVisible();
 await expect(page.locator('iframe')).toHaveCount(0);
 await page.getByRole('button',{name:'Load video: Your sleep-music reference',exact:true}).click();
 await expect(page.locator('iframe')).toHaveCount(1);
 await page.getByText('Try longer YouTube music',{exact:true}).click();
 await expect(page.locator('iframe')).toHaveCount(0);
 const csp=(await request.get('/support-listening')).headers()['content-security-policy'];
 expect(csp).toContain('frame-src https://www.youtube-nocookie.com;');expect(csp).toContain("frame-ancestors 'none'");
});
