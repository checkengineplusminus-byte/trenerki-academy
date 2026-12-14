import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const origin='https://trenerki.com',source=n=>readFileSync('public/academy/'+n,'utf8');
const files=['driving-world.html','driving-world-engine.js','driving-authored-mesh.js','driving-authored-renderer.js','driving-world-gpu.js'],digest=createHash('sha256');
files.forEach((n,i)=>{if(i)digest.update('\0');digest.update(source(n));});const expected=digest.digest('hex');
let manifest;
for(let i=0;i<45;i++){
 const res=await fetch(origin+'/academy/driving-release.json?materials-qa='+Date.now(),{cache:'no-store'});assert.equal(res.status,200);
 const m=await res.json();if(m.sourceHash===expected){manifest=m;break;}
 if(i%6===0)console.log('Awaiting exact scene-material release',i);await new Promise(r=>setTimeout(r,20000));
}
assert.ok(manifest,'exact scene material release is not deployed');
const E=new Function(source('driving-world-engine.js')+';return worldEngine({population:false});')(),mobile=process.env.MODE==='mobile';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const night of [false,true])for(const category of ['B','B+E']){
  const index=E.R.vehicles.findIndex(v=>v.cat===category&&!v.model),plot=E.panelEstateCatalog.find(p=>p.horizontal),road=E.roads[plot.road];
  const state=E.fresh(index,false,'city');Object.assign(state,E.lane(road,1,Math.max(8,plot.u-24)),{a:road.a,v:0,t:20,worldT:Date.parse(night?'2026-12-14T22:00:00Z':'2026-12-14T11:00:00Z')/1000,roadQuiz:null,dist:123,earned:41,gameLost:7,legalPoints:3,finesPLN:100,missionCompleted:{[category]:[2,3]}});E.restoreTrailer(state,{});assert.ok(E.startMission(state,1));
  const game=Object.fromEntries(['x','y','a','t','worldT','fuel','fuelCapacity','dist','score','earned','gameLost','consumption','trailerState','legalPoints','finesPLN','mission','missionCompleted'].map(k=>[k,state[k]]));game.v=0;game.nearTraffic=E.nearbyTrafficSave(state);
  const fixture={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:index,zoom:4,bank:0,game};
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1363,height:936},isMobile:mobile,hasTouch:mobile,timezoneId:'Europe/Warsaw',serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({fixture,stamp})=>{if(window===window.top)window.fixture=fixture;const RealDate=Date;window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[stamp]));}static now(){return stamp;}};},{fixture,stamp:state.worldT*1000});
  await page.route(origin+'/__drive_materials_qa__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}</style><script>addEventListener("message",e=>{if(e.origin!==location.origin||e.source!==document.querySelector("iframe").contentWindow)return;if(e.data?.type==="trenerki-driving-ready")e.source.postMessage({type:"trenerki-driving-restore",mode:"journey",snapshot:window.fixture},location.origin);if(e.data?.type==="trenerki-driving-save")window.checkpoint=e.data.snapshot})</script><iframe src="'+manifest.path+'?account=1"></iframe>'}));
  await page.goto(origin+'/__drive_materials_qa__',{waitUntil:'domcontentloaded',timeout:60000});const frame=page.frameLocator('iframe');
  await frame.locator('#road-quiz-0').click({timeout:90000});await frame.locator('#road-quiz').waitFor({state:'hidden',timeout:15000});
  const expectedBank=await frame.locator('#road-quiz-result').getAttribute('data-wrong')==='true'?-1:5;
  await frame.locator('#map[data-render="ok"]').waitFor({timeout:30000});await page.waitForTimeout(1200);
  assert.equal(await frame.locator('#light-mode').textContent(),night?'Noc':'Dzień');assert.equal(await frame.locator('#restart').count(),0);
  const hud=await frame.locator('.stage').evaluate(stage=>{
   const box=s=>{const b=stage.querySelector(s).getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom};};
   return {map:box('#map'),gps:box('#gps-hud'),limit:box('#limit'),sign:box('#sign-ahead')};
  });
  const overlaps=(a,b)=>a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
  assert.ok(!overlaps(hud.gps,hud.limit),'published GPS leaves speed limit visible');
  assert.ok(!overlaps(hud.gps,hud.sign),'published GPS leaves road sign visible');
  assert.ok(hud.gps.left>=hud.map.left&&hud.gps.right<=hud.map.right&&hud.gps.bottom<=hud.map.bottom,'published GPS fits within road');
  const rendered=await frame.locator('body').evaluate(()=>({mesh:DrivingAuthoredMesh.trainingSpec,renderer:DrivingAuthoredRenderer.status}));
  assert.equal(rendered.mesh.height,1.55);assert.equal(rendered.renderer.error,null);assert.equal(rendered.renderer.state,'ready');assert.ok(rendered.renderer.draws.main>0);
  await page.screenshot({path:'/tmp/driving-public-materials-'+(mobile?'phone':'desktop')+'-'+(night?'night':'day')+'-'+category.replace('+','-')+'.png'});
  await page.evaluate(()=>{document.querySelector('iframe').contentWindow.postMessage({type:'trenerki-driving-save-now',mode:'journey'},location.origin);});
  await page.waitForFunction(()=>window.checkpoint?.game?.x>0);
  const checkpoint=await page.evaluate(()=>window.checkpoint);assert.equal(checkpoint.vehicle,index);assert.equal(checkpoint.bank,expectedBank);assert.equal(checkpoint.zoom,4);assert.ok(!checkpoint.game.accident);assert.ok(Math.hypot(checkpoint.game.x-state.x,checkpoint.game.y-state.y)<1);assert.deepEqual(errors,[]);
  await page.evaluate(()=>{window.fixture=window.checkpoint;window.checkpoint=null;document.querySelector('iframe').contentWindow.location.reload();});
  await frame.locator('#road-quiz-0').waitFor({state:'visible',timeout:90000});await page.waitForFunction(()=>window.checkpoint?.game?.x>0);
  const resumed=await page.evaluate(()=>window.checkpoint);
  assert.equal(resumed.bank,checkpoint.bank);assert.equal(resumed.game.mission.id,checkpoint.game.mission.id);assert.equal(resumed.game.mission.phase,checkpoint.game.mission.phase);
  for(const key of ['earned','gameLost','dist','legalPoints','finesPLN','missionCompleted'])assert.deepEqual(resumed.game[key],checkpoint.game[key],key+' survives public-frame reload');
  assert.ok(Math.hypot(resumed.game.x-checkpoint.game.x,resumed.game.y-checkpoint.game.y)<.01);assert.deepEqual(errors,[]);
  console.log('PUBLIC MATERIALS PASS',JSON.stringify({version:manifest.version,sourceHash:expected,mobile,night,category,renderer:rendered.renderer,errors}));await context.close();
 }
}finally{await browser.close();}
