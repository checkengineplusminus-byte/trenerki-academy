import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false}),base=process.argv[2]||'http://127.0.0.1:8787',browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
const pageSource=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
try{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:760},hasTouch:width===390,isMobile:width===390});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const g=E.fresh(),site=E.dealers[0],target=E.gpsSiteTarget(site.id),r=E.roads[target.road];
  Object.assign(g,E.lane(r,1,target.u),{a:r.a,bank:10000});
  await page.addInitScript(s=>{if(!localStorage.getItem('trenerki-world-3'))localStorage.setItem('trenerki-world-3',JSON.stringify(s));},{version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,bank:10000,vehicle:g.index,zoom:3,game:g});
  await page.route('**/academy/garage-test',route=>route.fulfill({contentType:'text/html',body:pageSource}));
  const open=async()=>{await page.goto(base+'/academy/garage-test');await page.locator('#road-quiz-0').click();await page.locator('#dealer-tab').waitFor({state:'visible'});};
  await open();const balance=async()=>parseInt(await page.locator('#garage-balance').innerText(),10),before=await balance();
  await page.screenshot({path:'/tmp/academy-dealer-cars-'+width+'.png'});
  assert.equal(await page.locator('#garage-list .garage-row').count(),5);
  assert.equal(await page.locator('.garage-preview[data-renderer="shared-world-mesh"]').count(),5);
  const previews=await page.locator('.garage-preview').evaluateAll(canvases=>canvases.map(c=>({model:c.dataset.model,colors:new Set(Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data).filter((_,i)=>i%16===0)).size})));assert.equal(new Set(previews.map(p=>p.model)).size,5);assert.ok(previews.every(p=>p.colors>20));
  await page.locator('#garage-list button').first().click();assert.equal(await balance(),before-1000);
  await page.locator('#garage-category').selectOption('A');assert.equal(await page.locator('#garage-list .garage-row').count(),5);
  await page.locator('#garage-list button').last().click();assert.equal(await balance(),before-9000);
  await page.screenshot({path:'/tmp/academy-dealer-'+width+'.png'});
  await page.locator('#garage-tab').click();await page.locator('.garage-row').filter({hasText:'Grom RR'}).getByText('Wybierz').click();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  assert.equal(E.vehicle((await saved()).vehicle).top,300);
  await open();await page.locator('#garage-tab').click();await page.locator('#garage-category').selectOption('A');
  const beforeSale=await balance(),bike=page.locator('.garage-row').filter({hasText:'Grom RR'});assert.match(await bike.innerText(),/aktualny pojazd/);
  await bike.getByText('Sprzedaj · 1000 pkt').click();assert.equal(await balance(),beforeSale+1000);
  assert.equal((await saved()).game.ownedModels.length,1);await page.locator('#garage-close').click();
  await page.locator('#garage-toggle').click();assert.equal(await page.locator('#garage-title').innerText(),'Mój garaż');
  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS actual dealership entry, both catalogues, purchase, selection, page reload, sale and garage button at',width);
 }
}finally{await browser.close();}
