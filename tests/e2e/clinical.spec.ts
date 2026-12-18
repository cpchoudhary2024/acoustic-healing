import { test,expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("medical consultation checklist saves locally, downloads, restores and clears",async({page})=>{
 await page.goto('/conditions/tinnitus');
 await expect(page.getByRole('heading',{name:'How sound is used in care'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'General wellness sounds'})).toHaveCount(0);
 await page.getByRole('checkbox').first().check();
 await page.getByRole('button',{name:'Save checklist',exact:true}).click();
 await expect(page.getByRole('status')).toHaveText('Checklist saved on this device.');
 await page.reload();
 await page.getByRole('button',{name:'Load saved checklist'}).click();
 await expect(page.getByRole('checkbox').first()).toBeChecked();
 const download=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download checklist'}).click();
 expect((await download).suggestedFilename()).toBe('sound-care-consultation.txt');
 await page.getByRole('button',{name:'Clear checklist'}).click();
 await page.getByRole('button',{name:'Load saved checklist'}).click();
 await expect(page.getByRole('checkbox').first()).not.toBeChecked();
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});
test("condition pages show specific acoustic boundaries without a treatment player",async({page})=>{
 for(const slug of ['tinnitus','parkinson-gait','sleep-difficulty','stress-anxiety','pain','sound-sensitivity','low-mood','attention','dementia-music']) {
  await page.goto('/conditions/'+slug);
  await expect(page.getByRole('heading',{name:'How sound is used in care'})).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(3);
  await expect(page.getByRole('button',{name:'Play',exact:true})).toHaveCount(0);
 }
 await page.goto('/conditions/parkinson-gait');
 await expect(page.getByText(/isn't something to try alone/)).toBeVisible();
});
