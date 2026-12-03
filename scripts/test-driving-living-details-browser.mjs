import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),base=process.argv[2]||'http://127.0.0.1:8787';
const r=E.roads.find(r=>!r.oneway&&!r.urban&&!r.motorway&&!r.expressway&&!r.ramp&&!r.station&&!r.feature.parking&&!r.waterCrossings?.length&&r.len>1500&&r.width<12);
const fuelId=Array.from({length:20},(_,i)=>'render-tanker-'+i).find(id=>E.adrCargo({model:'tanker',id}));
const scenes=[
 {name:'adr',kind:'adr'},
 {name:'tanker',kind:'tanker'},
 {name:'trail',kind:'trail'},
 {name:'winch',elapsed:10},
 {name:'secured',elapsed:15},
 {name:'departure',elapsed:20}
];
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});let environments=0;
try{
 for(const scene of scenes)for(const viewport of [{width:390,height:760},{width:1280,height:760}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  const game={...E.fresh(),...E.lane(r,1,140),a:r.a,worldT:0};let recovered=null;
  if(scene.elapsed){
   const w={...E.lane(r,1,170),id:'render-wreck',kind:'car',model:'polonez',road:r.id,dir:1,a:r.a,length:4.4,width:1.8,color:'#b56550',damage:{severity:.7,side:1}};
   recovered=E.createRecovery(game,w);assert.ok(recovered.plan);recovered.elapsed=scene.elapsed;recovered.departed=scene.elapsed>17?6:0;game.npcRecovery=[recovered];
   const truck=E.recoveryTruckPose(recovered),p=E.recoveryWreckPose(recovered);Object.assign(game,{x:truck.x-Math.cos(truck.a)*18,y:truck.y-Math.sin(truck.a)*18,a:truck.a});
  }else if(scene.kind==='trail'){
   const path=E.footpaths.find(p=>p.kind==='trail'),seg=path.segments[0];Object.assign(game,{...seg.A,a:Math.atan2(seg.dy,seg.dx)});
  }
  const snapshot={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:game.index,bank:0,zoom:4,game};
  await page.addInitScript(snapshot=>{if(!localStorage.getItem('trenerki-world-3'))localStorage.setItem('trenerki-world-3',JSON.stringify(snapshot));const stamp=Date.UTC(2026,6,6,12);const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return stamp;}};},snapshot);
  await page.route('**/academy/living-details-test',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;window.__qaSave=()=>save();function save(){')}));
  await page.goto(base+'/academy/living-details-test');await page.locator('#road-quiz-0').click();await page.locator('#road-quiz-result').waitFor({state:'hidden',timeout:15000});
  if(scene.kind==='adr'){
   await page.evaluate(({road,id})=>{const E=window.__qaEngine,g=window.__qaGame(),r=E.roads[road],n={id,model:'tanker',kind:'car',color:'#a7bbc0',road:r.id,dir:-1,d:r.len-152,v:14};g.traffic=[n];E.adrEncounterTick(g);n.d+=24;g.worldT+=.5;E.adrEncounterTick(g);},{road:r.id,id:fuelId});
   await page.locator('#adr-notice').waitFor({state:'visible'});assert.match(await page.locator('#adr-title').innerText(),/ADR (33 \/ 1203|30 \/ 1202)/);
   await page.evaluate(()=>{window.__qaSave();});
  }
  if(scene.elapsed)await page.evaluate(elapsed=>{const g=window.__qaGame();g.npcRecovery[0].elapsed=elapsed;g.npcRecovery[0].departed=elapsed>17?6:0;g.npcRecovery[0].lastAt=g.worldT;},scene.elapsed);
  if(scene.kind==='tanker')await page.evaluate(({road,id})=>{const E=window.__qaEngine,g=window.__qaGame(),r=E.roads[road];g.traffic=[{id,kind:'car',model:'tanker',road:r.id,dir:1,d:154,v:0,color:'#a7bbc0'}];},{road:r.id,id:fuelId});
  await page.screenshot({path:'/tmp/living-'+scene.name+'-'+viewport.width+'.png'});
  assert.deepEqual(errors,[],scene.name);
  const sample=await page.locator('#map').evaluate(c=>{const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pixels.length;i+=4*43)colors.add(pixels[i]+','+pixels[i+1]+','+pixels[i+2]);return colors.size;});assert.ok(sample>30);
  if(scene.kind==='tanker'){const orange=await page.locator('#map').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let y=0;y<c.height*.65;y++)for(let x=Math.floor(c.width*.3);x<c.width*.7;x++){const i=(y*c.width+x)*4;if(d[i]>190&&d[i+1]>75&&d[i+1]<185&&d[i+2]<80)n++;}return n;});assert.ok(orange>6,'actual orange ADR plate must be visible on the tanker: '+orange);}
  if(scene.elapsed){const bodies=await page.evaluate(()=>{const E=window.__qaEngine,g=window.__qaGame();return E.npcRecoveryVehicles(g).map(o=>({id:o.n.id,kind:o.n.kind,z:o.p.z,towed:!!o.n.towed,loading:!!o.n.loading}));});assert.ok(bodies.some(o=>o.kind==='tow')&&bodies.some(o=>o.id==='render-wreck'));
   if(scene.elapsed>=14)assert.ok(bodies.some(o=>o.towed&&Math.abs(o.z-.86)<.001));
  }
  if(scene.kind==='adr'){
   await page.reload();await page.locator('#road-quiz-0').click();await page.locator('#road-quiz-result').waitFor({state:'hidden',timeout:15000});
   const history=await page.evaluate(()=>window.__qaGame().adrHistory);assert.equal(history.length,1,'ADR encounter survives save and reload');
  }
  console.log('PASS living browser',scene.name,viewport.width,'colors',sample);environments++;await context.close();
 }
}finally{await browser.close();}
console.log('PASS',environments,'desktop / touch-phone map, tanker / ADR / ramp / loaded / departure scenes');
