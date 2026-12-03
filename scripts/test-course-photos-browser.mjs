#!/usr/bin/env node
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=(process.argv[2]||'http://127.0.0.1:8787').replace(/\/+$/,'');
const browser=await chromium.launch({headless:true});
let bad=false;
for(const [name,viewport] of [['iphone',{width:390,height:844}],['desktop',{width:1365,height:900}]]){
 const ctx=await browser.newContext({viewport,isMobile:name==='iphone',hasTouch:name==='iphone'});
 const page=await ctx.newPage();
 try{
  // Simulate a slow manifest: photo URL must still be populated immediately.
  await page.route('**/academy/course-photo-manifest.json',async route=>{
   await new Promise(resolve=>setTimeout(resolve,1500));
   await route.continue();
  });
  // Slow down one visible course image to inspect the loading fallback.
  await page.route('**/academy/photos/zaufany-wolontariusz.webp**',async route=>{
   await new Promise(resolve=>setTimeout(resolve,2000));
   await route.continue();
  });
  await ctx.route('https://upload.wikimedia.org/**',route=>route.fulfill({
   status:200,contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},
   body:'<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1007"><rect width="1920" height="1007" fill="#edf1f5"/></svg>'
  }));
  await page.route('**/rest/v1/**',route=>route.fulfill({status:503,contentType:'application/json',body:'[]'}));
  const r=await page.goto(base+'/academy/index.html',{waitUntil:'domcontentloaded'});
  assert.equal(r?.status(),200);
  const card=page.locator('.free-starter-grid .course-card[data-course-id="zaufany-wolontariusz"]');
  const photo=card.locator('img.card-photo');
  const waiting=card.locator('.card-media-loading');
  await card.waitFor({state:'attached'});
  assert.match(await photo.getAttribute('src'),/zaufany-wolontariusz\.webp/);
  assert.equal(await waiting.isVisible(),true,'Loading title must show before image is ready');
  assert.match(await waiting.innerText(),/Zaufany wolontariusz/);
  await page.waitForFunction(()=>{
    const media=document.querySelector('.free-starter-grid [data-course-id="zaufany-wolontariusz"] .card-media');
    return !!media?.classList.contains('has-course-photo');
  },null,{timeout:20000});
  assert.equal(await photo.evaluate(el=>el.naturalWidth>0),true);
  assert.equal(await photo.evaluate(el=>getComputedStyle(el).opacity),'1','Loaded photo must be visible');
  assert.equal(await waiting.isVisible(),false,'Loading title should disappear after successful image load');
  const driving=page.locator('[data-course-id="driving-academy"] img.card-photo');
  await driving.waitFor({state:'visible'});
  await driving.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>{const img=document.querySelector('[data-course-id="driving-academy"] img.card-photo');return img?.complete&&img.naturalWidth===1600&&img.naturalHeight===900;},null,{timeout:20000});
  assert.equal(await driving.getAttribute('loading'),'lazy');
  assert((await driving.boundingBox()).height>80,name+': Driving Academy photo must be visibly rendered');
  const drivingPage=await ctx.newPage();
  try{
   const response=await drivingPage.goto(base+'/academy/driving-academy.html',{waitUntil:'domcontentloaded'});
   assert.equal(response?.status(),200);
   const art=drivingPage.locator('.driving-art img');
   await art.waitFor({state:'visible'});
   await drivingPage.waitForFunction(()=>{const img=document.querySelector('.driving-art img');return img?.complete&&img.naturalWidth===1600&&img.naturalHeight===900;},null,{timeout:20000});
   assert((await art.boundingBox()).height>80,name+': landing image must be visible');
  }finally{await drivingPage.close();}
  await page.evaluate(()=>window.scrollTo(0,0));


  assert.equal(await page.locator('#course-cards .course-card').count(),7);
  const courseImages=page.locator('#course-cards img.card-photo');
  const missing=await courseImages.evaluateAll(nodes=>nodes.filter(img=>!img.getAttribute('src')).map(x=>x.dataset.coursePhoto));
  assert.deepEqual(missing,[],'No course may wait for a manifest before receiving its photo URL');
  // Verify all seven thumbnails after they enter the viewport (not just one).
  const cards=page.locator('#course-cards .course-card');
  await courseImages.evaluateAll(nodes=>nodes.forEach(img=>{img.loading='eager'}));
  await page.waitForFunction(()=>[...document.querySelectorAll('#course-cards img.card-photo')].length===7&&
   [...document.querySelectorAll('#course-cards img.card-photo')].every(img=>img.complete&&img.naturalWidth>0),null,{timeout:20000});
  const rendering=await cards.evaluateAll(nodes=>nodes.map(card=>{
    const img=card.querySelector('img.card-photo');
    const media=card.querySelector('.card-media');
    const rect=card.getBoundingClientRect();
    return {id:card.dataset.courseId,opacity:getComputedStyle(img).opacity,mediaHeight:media.getBoundingClientRect().height,
      cardHeight:rect.height,photoReady:img.complete&&img.naturalWidth>0};
  }));
  assert(rendering.every(c=>c.photoReady&&c.opacity==='1'),name+': blank course covers '+JSON.stringify(rendering));
  if(name==='iphone')assert(rendering.every(c=>c.cardHeight<285),
    'Mobile cards are too tall: '+JSON.stringify(rendering));
  // The first visit shows a short featured list, but "Wszystkie" must reveal all offers.
  assert.equal(await cards.count(),7,'Exactly seven featured cards by default');
  await page.locator('.catalog-show-all').click();
  assert.equal(await cards.count(),84,'The full public catalogue must remain discoverable');
  // Validate the full catalogue on each viewport, not only six featured cards.
  const fullImages=page.locator('#course-cards img.card-photo');
  assert((await fullImages.count())>6,'Full catalogue image check must not be empty');
  await fullImages.evaluateAll(nodes=>nodes.forEach(img=>{img.loading='eager'}));
  await page.waitForFunction(()=>[...document.querySelectorAll('#course-cards img.card-photo')].every(img=>img.complete&&img.naturalWidth>0),null,{timeout:60000});
  const failedImages=await fullImages.evaluateAll(nodes=>nodes.filter(img=>!img.complete||!img.naturalWidth||getComputedStyle(img).opacity==='0').map(img=>img.dataset.coursePhoto||img.src));
  assert.deepEqual(failedImages,[],name+': blank or hidden full catalogue images');

  await page.locator('#chips a[data-course-category]:not([data-course-category=""])').first().click();
  assert.equal(await cards.count(),9,'Construction filter must show its 9 relevant courses');
  await page.locator('#chips .chip').first().click();
  assert.equal(await cards.count(),84,'Wszystkie filter must not hide courses');
  await page.locator('#chips a[data-course-category]:not([data-course-category=""])').first().click();
    const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  assert(size.scroll<=size.client+3,'No horizontal overflow');
  await page.screenshot({path:'/tmp/trenerki-course-photo-'+name+'.png',fullPage:true});
  console.log('✓ '+name+': photo remains readable while loading, becomes visible, no manifest dependency');
 }catch(error){
  bad=true;console.error('✗ '+name+': '+(error.stack||error));
  try{await page.screenshot({path:'/tmp/trenerki-course-photo-'+name+'-error.png'})}catch{}
 }finally{await ctx.close()}
}
await browser.close();
if(bad)process.exitCode=1;
