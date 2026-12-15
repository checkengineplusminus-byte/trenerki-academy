import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:8787',browser=await chromium.launch({headless:true});
try{
 for(const scene of ['farm','tanker','learner']){
  const context=await browser.newContext({viewport:{width:1440,height:900},timezoneId:'Europe/Oslo'}),page=await context.newPage(),errors=[];
  // The realistic models no longer have floating labels. Verify actual
  // visible mesh polygons painted by the existing renderer instead.
  await page.addInitScript(()=>{window.__farmFaces=0;});
  await page.route('**/academy/driving-world.html?account=1',async route=>{
   const response=await route.fetch(),source=await response.text();
   const needle="if(projected.length>=3&&projected.every(q=>q&&q.every(Number.isFinite)))polygon(projected,f.colour);";
   assert.equal(source.split(needle).length,2,'exact production geometry hook');
   let instrumented=source.replace(needle,'if(projected.length>=3&&projected.every(q=>q&&q.every(Number.isFinite))){polygon(projected,f.colour);if(actor?.kind==="farm"&&!env.mirror&&!String(f.colour).startsWith("rgba(")&&Math.max(...projected.map(q=>q[0]))>0&&Math.min(...projected.map(q=>q[0]))<camera.width&&Math.max(...projected.map(q=>q[1]))>0&&Math.min(...projected.map(q=>q[1]))<camera.height)window.__farmFaces++;}');
   // Diagnose an actual input failure without increasing the 500 ms budget
   // or changing the original speed assertion. Test-only, never deployed.
   const keyHook=' function drivingKeyDown(e){',frameHook=' function frame(t){';
   assert.equal(instrumented.split(keyHook).length,2);
   assert.equal(instrumented.split(frameHook).length,2);
   instrumented=instrumented.replace(keyHook,keyHook+`
    if(window.__ruralTrace&&e.code==='ArrowUp')window.__ruralTrace.keys.push({target:e.target?.id,tag:e.target?.tagName,active:document.activeElement?.id,blocked:drivingInputBlocked(),focus:document.hasFocus()});
   `).replace(frameHook,frameHook+`
    if(window.__ruralTrace){const q=window.__ruralTrace.frames;q.push({t,running,ready,v:g.v,held:[...held.values()],blocked:drivingInputBlocked(),quiz:g.roadQuiz?.kind,mission:g.mission?.phase,practice:!!g.practiceExam,life:!!life?.open(),garage:garageMode,failed:renderFailed,settings:!$("settings-panel").hidden,theory:!$("theory-panel").hidden,missionPanel:!$("mission-panel").hidden});if(q.length>16)q.shift();}
   `);
   await route.fulfill({response,body:instrumented});
  });
  page.on('pageerror' ,e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2026-12-02T12:00:00+01:00'));
  await page.route('**/rural-test',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}iframe{width:100vw;height:100vh;border:0}</style></head><body><iframe src="/academy/driving-world.html?account=1"></iframe><script>const f=document.querySelector('iframe');window.snapshots=[];addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==f.contentWindow)return;if(e.data?.type==='trenerki-driving-save')snapshots.push(e.data.snapshot);if(e.data?.type!=='trenerki-driving-ready')return;const E=f.contentWindow.worldEngine(),g=E.fresh();const scene=${JSON.stringify(scene)};let r,d=0,dir=1;if(scene==='learner'){const n=E.learnerCatalog.find(n=>E.vehicle(n.trainingIndex).cat==='C+E');r=E.roads[n.road];d=n.d-55;dir=n.dir;}else{const s=E.farmSites[0];r=E.roads[s.road];d=s.d-35;}const index=scene==='tanker'?E.R.vehicles.findIndex(v=>v.model==='tanker'):E.defaultVehicle;Object.assign(g,E.lane(r,dir,d),{a:E.direct(r,dir).a,index,dist:12345,fuel:31});f.contentWindow.postMessage({type:'trenerki-driving-restore',mode:'journey',snapshot:{version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:index,bank:50,zoom:2,game:g}},location.origin);});</script></body></html>`}));
  try{
   await page.goto(base+'/rural-test');const f=page.frameLocator('iframe');await f.locator('#road-quiz-0').waitFor({state:'visible'});await f.locator('#road-quiz-0').click();await page.waitForTimeout(800);
   await page.screenshot({path:'/tmp/trenerki-rural-'+scene+'.png'});assert.deepEqual(errors,[]);
   if(scene==='tanker')assert.ok((await f.locator('#vehicle-info').textContent()).includes('33 / 1203'));
   if(scene==='farm'){
    await f.locator('#map[data-render="ok"]').waitFor({state:'visible'});
    assert.ok(await f.locator('#map').evaluate(()=>window.__farmFaces>=10),'at least ten actual visible polygons of a working farm machine are painted during daytime');
    const before=await page.evaluate(()=>snapshots.at(-1));await f.locator('#category').selectOption('T');
    await page.waitForFunction(()=>snapshots.at(-1)?.vehicle===16);const after=await page.evaluate(()=>snapshots.at(-1));
    assert.equal(after.game.x,before.game.x);assert.equal(after.game.y,before.game.y);assert.equal(after.game.dist,12345);assert.equal(after.game.fuel,31);assert.equal(after.bank,before.bank);assert.equal(after.game.schoolState.length,160);assert.ok(after.game.worldT>=before.game.worldT);
    await f.locator('#map').evaluate(()=>{window.__ruralTrace={frames:[],keys:[]};});
    await page.keyboard.down('ArrowUp');await page.waitForTimeout(500);await page.keyboard.up('ArrowUp');
    const speed=Number(await f.locator('#speed').textContent());
    if(!(speed>0))console.error('RURAL SWITCH INPUT TRACE',JSON.stringify(await f.locator('#map').evaluate(()=>({trace:window.__ruralTrace,active:document.activeElement?.id,focus:document.hasFocus(),state:document.querySelector('#map').dataset.render,status:document.querySelector('#status')?.textContent}))));
    assert.ok(speed>0,'switch does not leave a hidden modal blocking driving');
   }
   if(scene==='learner'){
    const count=await f.locator('#map').evaluate(()=>{const E=worldEngine(),snapshot=parent.snapshots.at(-1),g=E.fresh();E.restoreWorldPopulation(g,snapshot.game.schoolState);return E.initLearners(g).filter(n=>{const p=E.npcPoint(n);return Math.hypot(p.x-snapshot.game.x,p.y-snapshot.game.y)<150;}).length;});assert.ok(count>0);
   }
   console.log('PASS actual rural browser scene',scene);
  }catch(e){await page.screenshot({path:'/tmp/trenerki-rural-'+scene+'-failure.png'});console.error(errors);throw e;}finally{await context.close();}
 }
}finally{await browser.close();}
