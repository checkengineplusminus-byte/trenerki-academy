import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import engine from '../public/academy/driving-world-engine.js';
import paint from '../public/academy/driving-paint.js';
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM}),E=engine({population:false});
const site=paint.shops(E).find(s=>s.road===19302),lot=E.dealers[0];
const dest=E.gpsSiteTarget(lot.id),car=E.lane(E.roads[dest.road],1,dest.u);
try{
 for(const test of ['road','paint','foot-paint','foot-dealer']){
  const p=await browser.newPage({viewport:{width:390,height:805},isMobile:true,hasTouch:true}),errors=[];
  p.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  const g=E.fresh(),dealer=test==='foot-dealer',r=E.roads[site.road];
  const where=dealer?car:test==='road'?E.lane(r,1,site.u):site;
  Object.assign(g,{x:where.x,y:where.y,a:dealer?E.roads[dest.road].a:test==='road'?r.a:site.building.a+Math.PI/2,freeDrive:true,bank:3000});
  if(test.startsWith('foot')){
   const door=dealer?{x:g.x+3,y:g.y,a:g.a}:site.door;
   g.playerAvatar={version:1,outside:true,...door,walkDistance:30,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
  }
  await p.addInitScript(s=>{localStorage.setItem("trenerki-driving-free-v1","on");localStorage.setItem("trenerki-world-3",JSON.stringify(s));},{version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,bank:3000,vehicle:g.index,game:g});
  await p.goto((process.argv[2]||'http://127.0.0.1:8787')+(process.env.DRIVING_PATH||'/academy/driving-world.html'));
  await p.locator('#map-state').waitFor({state:'hidden'});await p.waitForTimeout(500);
  const entry=p.locator('#service-enter');
  assert.equal(await p.isVisible('#garage-panel'),false);
  if(test==='road')assert.equal(await entry.isVisible(),false);
  else{
   await entry.waitFor({state:'visible'});
   assert.equal(await entry.innerText(),dealer?'Wejdź do komisu':test==='paint'?'Wjedź do lakierni':'Wejdź do lakierni');
   await entry.tap();assert.equal(await p.isVisible('#garage-panel'),true);
   if(dealer){await p.locator('#garage-list button').first().tap();assert.equal(parseInt(await p.innerText('#garage-balance')),2000);}
   else {await p.locator('[data-paint]').first().tap();await p.locator('#paint-apply').tap();assert.match(await p.innerText('.finish-note'),/Nowy lakier/);}
   await p.locator('#garage-close').tap();await p.waitForTimeout(400);assert.equal(await p.isVisible('#garage-panel'),false);
  }
  assert.deepEqual(errors,[]);await p.context().close();console.log('PASS',test);
 }
}finally{await browser.close();}
