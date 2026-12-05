import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 for(const [width,height] of [[390,700],[852,390],[1280,720]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<900});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8787/academy/driving-world.html');
  await page.locator('#map-state').waitFor({state:'hidden',timeout:45000});
  const q=page.locator('#road-quiz');if(await q.isVisible())await page.locator('#road-quiz-0').click();
  await page.locator('#settings-toggle').click();await page.locator('#city-economy-panel summary').click();
  await page.waitForFunction(()=>document.querySelector('#city-economy-summary').textContent.includes('313/313'),{},{timeout:45000});
  assert.ok((await page.locator('#city-economy-summary').textContent()).includes('5 firm budowlanych'));
  await page.locator('#city-life-enable').click();assert.ok(await page.locator('#city-life-wallet').isVisible());
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-city-economy-v1')));
  assert.equal(saved.player.active,true);assert.equal(saved.projects.length,5);
  assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS living economy controls and saved state at three mobile/desktop viewport sizes');
}finally{await browser.close();}
