import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const origin = process.argv[2] || 'http://127.0.0.1:8787';
const manifest = JSON.parse(readFileSync(new URL('../public/academy/course-photo-manifest.json', import.meta.url))).courses;
const browser = await chromium.launch();
try {
  for (const width of [390, 1365]) {
    const context = await browser.newContext({viewport:{width, height:900}, javaScriptEnabled:false});
    const page = await context.newPage();
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    for (const [slug, cover] of Object.entries(manifest)) {
      const folder = slug === 'ksiegowosc-od-podstaw' ? '/academy/' : '/academy/kursy/';
      const response = await page.goto(origin + folder + slug + '.html', {waitUntil:'domcontentloaded'});
      assert.equal(response.status(), 200, slug);
      const image = page.locator('main img.course-programme-photo');
      await image.scrollIntoViewIfNeeded();
      const result = await image.evaluate(async img => {
        await img.decode();
        const rect = img.getBoundingClientRect();
        return {width:img.naturalWidth, height:img.naturalHeight, left:rect.left, right:rect.right, shown:rect.height};
      });
      assert.equal(result.width, cover.width, slug);
      assert.equal(result.height, cover.height, slug);
      assert(result.left >= -1 && result.right <= width + 1 && result.shown >= 80, slug + ' clipped on viewport ' + width);
    }
    console.log('Decoded and displayed ' + Object.keys(manifest).length + ' course photos at ' + width + 'px with JavaScript disabled.');
    await context.close();
  }
} finally {
  await browser.close();
}
