import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),base=process.argv[2]||'http://127.0.0.1:8787';
function estateView(index){
 const lot=E.panelEstateCatalog[index],road=E.roads[lot.road];
 return {...E.lane(road,1,lot.u-18,0),a:road.a+lot.side*1.14};
}
const scenes=[
 {name:'estate-mobile',viewport:{width:390,height:760},pose:()=>estateView(9)},
 {name:'estate-desktop',viewport:{width:1280,height:760},pose:()=>estateView(0)},
 {name:'town',viewport:{width:390,height:760},pose:()=>E.fresh()},
 {name:'fields-ruts',viewport:{width:1280,height:760},pose:()=>{const h=E.surfaceSites.find(h=>h.type==='ruts');return {...E.lane(h.r,1,h.d-h.length/2-12),a:h.r.a};}},
 {name:'works',viewport:{width:852,height:330},pose:()=>{const z=E.workZones.find(z=>z.kind==='resurfacing');return {...E.workLane(z.r,1,z.d-10),a:z.r.a};}},
 {name:'potholes',viewport:{width:390,height:500},pose:()=>{const h=E.surfaceSites.find(h=>h.type==='pothole'&&h.lateral>0);return {...E.lane(h.r,1,h.d-10),a:h.r.a};}},
 {name:'buildings',viewport:{width:1920,height:1080},pose:()=>{const site=E.frontages.find(s=>s.buildings.some(b=>b.shape==='gable')),b=site.buildings[0],r=E.roadsNear(b.x,b.y,80).filter(r=>!r.feature.homeDrive).sort((a,c)=>E.projection(a,b.x,b.y).dist-E.projection(c,b.x,b.y).dist)[0];return {...E.lane(r,1,E.projection(r,b.x,b.y).u-12),a:r.a};}}
];
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
let environments=0;
try{
 for(const scene of scenes)for(const night of [false,true]){
  const ctx=await browser.newContext({viewport:scene.viewport,hasTouch:scene.viewport.width<900,isMobile:scene.viewport.width<500}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  const game={...E.fresh(),...scene.pose()},snapshot={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:game.index,bank:0,zoom:4,game};
  const stamp=Date.UTC(2026,6,5,night?23:7,15);
  await page.addInitScript(({snapshot,stamp})=>{localStorage.setItem('trenerki-world-3',JSON.stringify(snapshot));const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return stamp;}};},{snapshot,stamp});
  await page.route('**/academy/road-scenery-test',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;function save(){')}));
  await page.goto(base+'/academy/road-scenery-test');await page.locator('#road-quiz-0').click();
  await page.locator('#road-quiz-result').waitFor({state:'hidden',timeout:15000});
  await page.waitForTimeout(250);
  assert.deepEqual(errors,[],scene.name);
  assert.equal(await page.locator('#mirrors').isVisible(),true);
  const sample=await page.locator('#map').evaluate(c=>{const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pixels.length;i+=4*37)colors.add(pixels[i]+','+pixels[i+1]+','+pixels[i+2]);return {colors:colors.size,width:c.width,height:c.height};});
  assert.ok(sample.colors>30,scene.name+' must draw varied scenery '+JSON.stringify(sample));
  const times=await page.evaluate(()=>new Promise(resolve=>{const values=[];let last=performance.now();function sample(now){values.push(now-last);last=now;if(values.length<16)requestAnimationFrame(sample);else resolve(values);}requestAnimationFrame(sample);}));
  const ms=times.sort((a,b)=>a-b)[8];
  await page.screenshot({path:'/tmp/driving-scenery-'+scene.name+'-'+(night?'night':'day')+'.png'});
  console.log('PASS scenery',JSON.stringify({name:scene.name,viewport:scene.viewport,night,colors:sample.colors,medianFrameMs:Math.round(ms*10)/10}));
  if(scene.name.startsWith('estate-')){
   await page.locator('#map-toggle').click();
   const options=page.locator('#map-place option[value^="panel-block-"]');
   assert.equal(await options.count(),150);
   await page.locator('#map-place').selectOption('panel-block-002');
   assert.match(await page.locator('#gps-feedback').textContent(),/blok 2\b/);
   await page.locator('#map-close').click();
   assert.deepEqual(errors,[]);
  }
  environments++;await ctx.close();
 }
}finally{await browser.close();}
console.log('PASS',environments,'desktop / mobile / landscape / day / night render environments; screenshots inspected separately');
