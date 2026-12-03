import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),base=process.argv[2]||'http://127.0.0.1:8787';
const home=E.homeAccesses.find(h=>typeof h.site==='string'&&h.length>15&&h.length<35),village=E.homeAccesses.find(h=>E.urbanSites.find(s=>s.id===h.site)?.kind==='village');
const road=E.roads.find(r=>E.roadSurfaceDetails(r).some(d=>d.kind==='manhole')),cover=E.roadSurfaceDetails(road).find(d=>d.kind==='manhole');
const poses=[{name:'driveway',pose:{...E.lane(home.segments[0],1,home.length-9,0),a:Math.atan2(home.segments[0].dy,home.segments[0].dx)}},{name:'village-property',pose:{...E.lane(village.segments[0],1,village.length-10,0),a:Math.atan2(village.segments[0].dy,village.segments[0].dx)}},{name:'manhole',pose:{...E.lane(road,1,cover.d-5,cover.lateral),a:road.a}}];
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});let count=0;
try{
 for(const scene of poses)for(const viewport of [{width:390,height:760},{width:1280,height:760}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const game={...E.fresh(),...scene.pose,roadQuiz:null},snapshot={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:game.index,bank:0,zoom:4,game};
  await page.addInitScript(snapshot=>{localStorage.setItem('trenerki-world-3',JSON.stringify(snapshot));const stamp=Date.UTC(2026,6,6,11);const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return stamp;}};},snapshot);
  await page.route('**/academy/property-render-test',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;function save(){')}));
  await page.goto(base+'/academy/property-render-test');await page.locator('#road-quiz-0').click();await page.locator('#road-quiz-result').waitFor({state:'hidden',timeout:15000});
  await page.screenshot({path:'/tmp/property-'+scene.name+'-'+viewport.width+'.png'});
  assert.deepEqual(errors,[]);assert.equal(await page.locator('#mirrors').isVisible(),true);
  if(scene.name!=='manhole')assert.match(await page.locator('#street').innerText(),/Podjazd/);
  console.log('PASS property rendering',scene.name,viewport.width);count++;await context.close();
 }
}finally{await browser.close();}
console.log('PASS',count,'property / cover browser views');
