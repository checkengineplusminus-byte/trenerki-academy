import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
const base=process.argv[2]||'http://127.0.0.1:8787';
// This suite runs against both the source tree and the minified Expo export.
await import('./test-driving-wheel.mjs');
// A driver must yield to a cyclist crossing the intended turn. Keep the
// live-world collision regression independent of the native-control fixture.
const turnFixtureTime='2026-12-08T19:01:04Z';
function verifyTurnTraffic(E,check){
 const r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(e=>!e.oneway).length>=4);
 function drive(sign,time,idle){
  const g=E.fresh(),out=E.turnExit(r,1,sign);
  Object.assign(g,E.lane(r,1,r.len-14),{a:r.a,worldT:time,weather:E.weatherAt(new Date(time*1000))});
  for(let i=0;i<idle*20;i++)E.advanceWorld(g,.05);
  let ticks=0;while(g.v*3.6<5.5&&!g.accident&&ticks++<120)E.step(g,{gas:true},.025);
  let seen=false;const turn=sign===1?'right':'left';
  for(let i=0;i<720&&!g.accident;i++){E.step(g,{gas:true,[turn]:true},.025);if(g.turnAssist)seen=true;if(seen&&!g.turnAssist)break;}
  for(let i=0;i<17&&!g.accident;i++)E.step(g,{gas:true,[turn]:sign===1},.025);
  return {g,out,side:E.projection(out.r,g.x,g.y).side*out.dir,seen};
 }
 const safe=Date.parse(turnFixtureTime)/1000;
 let clear=0;
 for(const sign of [1,-1])for(const idle of [0,1,2,3,4,6,8,12,16]){
  const {g,out,side,seen}=drive(sign,safe,idle);
  check(seen&&!g.accident&&!g.done&&g.dist>12&&side>0&&Math.abs(side-out.r.width*.25)<1.1&&Math.abs(E.ang(g.a-out.a))<.2,'clear native turn fixture '+JSON.stringify({sign,idle,side,dist:g.dist,victim:g.accident?.victim?.id}));
  clear++;
 }
 const collisionTime=Date.parse('2026-12-08T21:46:53.500Z')/1000;
 const {g}=drive(1,collisionTime,2);
 check(g.accident?.phase==='quiz'&&g.accident.victim?.kind==='cyclist'&&g.accident.victim?.id.startsWith('cycle-trip-0-1-2-'),'same live crossing at conflicting traffic phase must still trigger first aid: '+JSON.stringify(g.accident));
 return {clear,collision:g.accident.victim.id};
}
const browser=await chromium.launch({headless:true});
try{
 for(const [width,height,assisted=false] of [[390,300],[390,700],[852,330],[852,330,true],[1280,720]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<900});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/driving-frame-test',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}iframe{width:100%;height:100%;border:0}</style><script>addEventListener("message",e=>{if(e.origin===location.origin&&e.data?.type==="trenerki-driving-ready")e.source.postMessage({type:"trenerki-driving-restore",mode:"journey",snapshot:null},location.origin);if(e.origin===location.origin&&e.data?.type==="trenerki-driving-save")window.lastDrivingSave=e.data.snapshot})</script><iframe src="/academy/driving-world.html?account=1"></iframe>'}));
  await page.goto(base+'/driving-frame-test');
  const f=page.frameLocator('iframe');
  await f.locator('#map-state').waitFor({state:'hidden',timeout:20000});
  if(width<900)await f.locator('[data-key="gas"]').waitFor({state:'visible'});
  else{
   assert.ok(await f.locator('.controls').isHidden(),'no touch pedals on keyboard PCs');
   assert.ok(await f.locator('#key-guide').isVisible());
   assert.match(await f.locator('#key-guide').innerText(),/Spacja/);
  }
  await f.locator('#road-quiz').waitFor({state:'visible',timeout:20000});
  await f.locator('#road-quiz-0').click();
  await f.locator('#road-quiz').waitFor({state:'hidden'});
  assert.equal(await f.locator('[data-key="gas"]').isEnabled(),true);
  const check=()=>f.locator('#map').evaluate(c=>{
    const r=c.getBoundingClientRect(),p=document.querySelector('.left-panel').getBoundingClientRect(),ctx=c.getContext('2d');
    const data=ctx.getImageData(0,0,c.width,c.height).data,colors=new Set();
    for(let i=0;i<data.length;i+=Math.max(4,Math.floor(data.length/1500/4)*4))colors.add(data[i]+','+data[i+1]+','+data[i+2]);
    const stage=document.querySelector('.stage').getBoundingClientRect();return {w:r.width,h:r.height,colors:colors.size,clear:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===c,full:Math.abs(r.width-stage.width)<=2&&Math.abs(r.height-stage.height)<=2,overlay:getComputedStyle(document.querySelector('.left-panel')).pointerEvents==='none'};
  });
  if(width<900){
   const targets=await f.locator('.controls').evaluate(panel=>{
    const box=sel=>panel.querySelector(sel).getBoundingClientRect();
    const g=box('[data-key="gas"]'),l=box('[data-key="left"]'),r=box('[data-key="right"]'),s=box('[data-signal="1"]'),p=panel.getBoundingClientRect();
    return {gas:g.height,left:l.height,right:r.height,signal:s.height,gasRatio:g.width/(p.width-20),steerRatio:r.width/(p.width-20),clear:g.right<l.left&&l.right<r.left&&r.bottom<s.top&&s.bottom<=p.bottom+1};
   });
   assert.ok(Math.min(targets.gas,targets.left,targets.right,targets.signal)>=(height<=430?43:55)&&targets.gasRatio>=.266&&targets.steerRatio>=.237&&targets.clear,JSON.stringify(targets));
   const clearance=await f.locator('#game').evaluate(game=>game.getBoundingClientRect().bottom-game.querySelector('.controls').getBoundingClientRect().bottom);
   assert.ok(clearance>=(height<=430?13:35),"controls too close to browser bottom: "+clearance);
  }
  const a=await check();assert.ok(a.w>=170&&a.h>=85&&a.colors>=8&&a.clear&&a.full&&a.overlay,JSON.stringify({width,height,a}));
  const layout=await f.locator('.stage').evaluate(stage=>{const q=sel=>stage.querySelector(sel),rect=el=>el.getBoundingClientRect(),map=rect(q('#map')),dash=rect(q('.dash'));return {dashOverlay:dash.left>=map.left&&dash.right<=map.right+1&&dash.bottom<=map.bottom+1,speedFont:parseFloat(getComputedStyle(q('#speed')).fontSize),labelFont:parseFloat(getComputedStyle(q('#sign-ahead')).fontSize)};});
  assert.ok(layout.dashOverlay&&layout.speedFont>=30&&layout.labelFont>=10,JSON.stringify(layout));
  assert.equal(await f.locator('#view').count(),0,'obsolete 2D toggle must stay removed');
  assert.equal(await f.locator('#category').isVisible(),true);
  assert.equal(await f.locator('#vehicle').isVisible(),false);
  assert.equal(await f.locator('#vehicle-info').isVisible(),false);
  const toolbar=await f.locator('.bar').evaluate(bar=>{
   const rect=id=>bar.querySelector(id).getBoundingClientRect(),a=rect('#tank'),b=rect('#category'),c=rect('#settings-toggle');
   return {height:bar.getBoundingClientRect().height,aligned:Math.abs(a.y-b.y)<2&&Math.abs(b.y-c.y)<2,adjacent:a.right<=b.left&&b.right<=c.left};
  });
  assert.ok(toolbar.aligned&&toolbar.adjacent&&toolbar.height<=40,JSON.stringify(toolbar));
  await f.locator('#settings-toggle').click();assert.ok(await f.locator('#vehicle').isVisible());
  if(width<900){
   // Exercise the shipped page without relying on private function names.
   await f.locator('#steer-wheel').tap();
   await f.locator('#settings-close').tap();
   const wheel=f.locator('#touch-wheel');
   await wheel.waitFor({state:'visible'});
   assert.ok(await f.locator('[data-key="left"]').isHidden());
   assert.ok(await f.locator('[data-key="right"]').isHidden());
   const b=await wheel.boundingBox(),x=b.x+b.width*.5,y=b.y+b.height*.5;
   const cdp=await context.newCDPSession(page);
   const slide=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:type==='touchEnd'?[]:[{id:9,x:x+dx,y}]});
   await slide('touchStart',0);
   await slide('touchMove',b.width*.26);
   assert.ok(Number(await wheel.getAttribute('aria-valuenow'))>0,'rightward hub slide');
   await slide('touchEnd',0);
   await cdp.detach();
   await f.locator('#settings-toggle').tap();
   await f.locator('#steer-buttons').tap();
   assert.equal(await f.locator('#steer-buttons').getAttribute('aria-pressed'),'true');
   // From the city spawn, automatic lane centring changes the initial
   // heading even with just the accelerator pressed. Isolate manual yaw
   // in each size, then repeat landscape with assistance left enabled.
   const help=f.locator('#turn-help');
   assert.equal(await help.getAttribute('aria-pressed'),'true');
   if(!assisted)await help.click();
   assert.equal(await help.getAttribute('aria-pressed'),String(assisted));
   console.log('PASS wheel and button switching in iframe',width,height);
  }
  await f.locator('#settings-close').click();
  const orientation=await f.locator('#map').evaluate(()=>{const E=worldEngine(),s=E.signs.find(s=>s.code==="B-20"),a=s.heading;return [0,Math.PI/2,Math.PI,-Math.PI/2].map(delta=>{const yaw=a+delta,c=E.cameraView(s.x-20*Math.cos(yaw),s.y-20*Math.sin(yaw),yaw,390,510,4.5);return E.signBoardView(s,c,yaw).face;});});
  assert.deepEqual(orientation,["front","edge","back","edge"]);
  const signs=await f.locator('#map').evaluate(c=>{
   const E=worldEngine(),s=E.signs.find(s=>s.code==="B-20"),r=c.getBoundingClientRect(),cam=E.cameraView(s.x-20*Math.cos(s.heading),s.y-20*Math.sin(s.heading),s.heading,r.width,r.height,4.5);
   return {size:E.signFacePixels(s,cam),back:E.signFacePixels(s,cam,false),hud:parseFloat(getComputedStyle(document.querySelector('#sign-ahead')).fontSize)};
  });
  assert.ok(signs.size>0&&signs.back===signs.size&&signs.hud>=12,JSON.stringify(signs));
  // Live minimap is visible and opens the current position; closing is a labelled button.
  const minimap=f.locator('#driving-minimap');
  await minimap.waitFor({state:'visible'});
  assert.equal(await minimap.getAttribute('data-scale-meters'),'200');
  assert.ok(Number.isFinite(Number(await minimap.getAttribute('data-x'))));
  // Keep the existing regional-map zoom test independent of local minimap zoom.
  if(width===852){
   await minimap.click();await f.locator('#overview').waitFor({state:'visible'});
   assert.match(await f.locator('#map-close').textContent(),/WRÓĆ DO JAZDY/);
   assert.ok((await f.locator('#map-close').boundingBox()).height>=40);
   await f.locator('#map-close').click();await minimap.waitFor({state:'visible'});
  }
  // Real mobile iframe pinch and drag (not a synthetic coordinate-only test).
  if(width===390&&height===700){
   const drive=f.locator('#map'),db=await drive.boundingBox(),dc=await context.newCDPSession(page);
   const dTouch=(type,touchPoints)=>dc.send('Input.dispatchTouchEvent',{type,touchPoints});
   const px=db.x+db.width/2,py=db.y+db.height*.48;
   const before=Number((await f.locator('#zoom').getAttribute('data-level')).split('/')[0]);
   await dTouch('touchStart',[{x:px-30,y:py,id:71},{x:px+30,y:py,id:72}]);
   await dTouch('touchMove',[{x:px-70,y:py,id:71},{x:px+70,y:py,id:72}]);
   await dTouch('touchEnd',[]);
   const enlarged=Number((await f.locator('#zoom').getAttribute('data-level')).split('/')[0]);
   assert.ok(enlarged>before,'driving view spreads to zoom in');
   await dTouch('touchStart',[{x:px-70,y:py,id:73},{x:px+70,y:py,id:74}]);
   await dTouch('touchMove',[{x:px-30,y:py,id:73},{x:px+30,y:py,id:74}]);
   await dTouch('touchEnd',[]);
   assert.equal(Number((await f.locator('#zoom').getAttribute('data-level')).split('/')[0]),before,'driving view pinch restores zoom');
   await f.locator('#map-toggle').click();
   const map=f.locator('#overview-canvas'),box=await map.boundingBox(),cdp=await context.newCDPSession(page);
   const touches=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   const x=box.x+box.width/2,y=box.y+box.height/2;
   await touches('touchStart',[{x:x-30,y,id:91},{x:x+30,y,id:92}]);
   await touches('touchMove',[{x:x-85,y,id:91},{x:x+85,y,id:92}]);
   await touches('touchEnd',[]);
   assert.equal(await f.locator('#gps-feedback').textContent(),'Wybierz cel na mapie.');
   const zoom=await f.locator('#overview-position').textContent();
   assert.ok(Number(zoom.match(/widok ([\d.]+) km/)?.[1])<95,'pinch must reduce visible world size');
   await f.locator('#map-practice').click();assert.ok((await f.locator('#gps-feedback').textContent()).includes('Plac manewrowy'));
   assert.equal(await f.locator('#map-go').isEnabled(),true);
   await f.locator('#map-cancel').click();await f.locator('#map-close').click();
  }
  // Actual touch steering while the accelerator is held; assert canvas remains
  // visible and the frame does not fall back to 2D during the moving turn.
  if(width<900){
   const gas=f.locator('[data-key="gas"]'),right=f.locator('[data-key="right"]');
   const cdp=await context.newCDPSession(page);
   const point=async (loc,id)=>{const b=await loc.boundingBox();assert.ok(b);return {x:b.x+b.width/2,y:b.y+b.height/2,id};};
   const foot=await point(gas,41),turnPoint=await point(right,42);
   const touches=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   // Record the public live heading from the instant the second finger
   // arrives. By the later account save the car may be straight again.
   await minimap.evaluate(m=>{
    const w=m.ownerDocument.defaultView;
    w.turnTrace=[];
    const record=()=>w.turnTrace.push(Number(m.dataset.heading));
    m.ownerDocument.addEventListener('touchstart',e=>{
     if(e.touches.length!==2||w.turnTrace.length)return;
     record();
     new MutationObserver(record).observe(m,{attributes:true,attributeFilter:['data-heading']});
    },{capture:true,passive:true});
   });
   await touches('touchStart',[foot]);
   await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>=8);
   await touches('touchStart',[foot,turnPoint]);await page.waitForTimeout(150);
   await touches('touchEnd',[]);
   await touches('touchStart',[foot]);await f.locator('#gas-mode').waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#gas-mode').textContent==='MANUAL');
   await touches('touchEnd',[]);
   await page.evaluate(()=>{const f=document.querySelector('iframe');window.lastDrivingSave=null;f.contentWindow.postMessage({type:'trenerki-driving-save-now',mode:'journey'},location.origin);});
   await page.waitForFunction(()=>window.lastDrivingSave?.game);
   const {changed,trace}=await page.evaluate(()=>({
    changed:window.lastDrivingSave.game.a,trace:document.querySelector('iframe').contentWindow.turnTrace
   }));
   const yaw=a=>Math.atan2(Math.sin(a-trace[0]),Math.cos(a-trace[0]));
   const peak=Math.max(...trace.map(yaw),yaw(changed));
   const report=JSON.stringify({width,height,assisted,start:trace[0],peak,saved:yaw(changed),samples:trace.length});
   console.log('Touch steering in real iframe',report);
   assert.ok(trace.length&&Number.isFinite(changed)&&peak>.003,'first right touch must turn car in real iframe '+report);
   if(!assisted){
    assert.ok(Math.abs(trace[0]+Math.PI/2)<.001,'manual mode steered before input '+report);
    assert.ok(yaw(changed)>.003&&Math.atan2(Math.sin(changed+Math.PI/2),Math.cos(changed+Math.PI/2))>.003,'manual turn must persist in checkpoint '+report);
   }
   const turn=await check();assert.ok(turn.colors>=8&&turn.clear&&turn.full&&turn.overlay,JSON.stringify(turn));
   // Close simultaneous fingers sharing a pedal: move only the second one.
   const brake=await point(f.locator('[data-key="brake"]'),44);
   const aFoot={...foot,id:43,x:foot.x-8},bFoot={...foot,id:44,x:foot.x+8};
   await touches('touchStart',[aFoot,bFoot]);
   await touches('touchMove',[aFoot,brake]);
   await page.waitForFunction(()=>{const d=document.querySelector('iframe').contentDocument;return d.querySelector('[data-key="gas"]').classList.contains('pressed')&&d.querySelector('[data-key="brake"]').classList.contains('pressed');});
   await touches('touchEnd',[]);
   assert.equal(await gas.evaluate(el=>el.classList.contains('pressed')),false);
   assert.equal(await f.locator('[data-key="brake"]').evaluate(el=>el.classList.contains('pressed')),false);
  }
  // Physical keyboard input in the real iframe, including concurrent keys.
  if(width>=900){
   await f.locator('#map').click({position:{x:Math.floor(a.w/2),y:Math.floor(a.h/2)}});
   await page.keyboard.down('KeyW');await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>0);
   await page.keyboard.down('KeyD');await page.waitForTimeout(200);await page.keyboard.up('KeyD');await page.keyboard.up('KeyW');
   await page.keyboard.down('KeyB');await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)===0);await page.keyboard.up('KeyB');
  }
  const blocked=await f.locator('#map-state').isVisible();assert.equal(blocked,false);
  assert.ok(!errors.length,errors.join('; '));
  if(width===390&&height===700){
   const model=worldEngine(),game=model.fresh();
   model.startAccident(game,{x:game.x,y:game.y,a:game.a},()=>.31);
   for(let i=0;i<3;i++){model.answerAccident(game,game.accident.orders[i].indexOf(0));model.nextAccidentQuestion(game);}
   game.accident.elapsed=3;
   const snapshot={version:1,world:model.WORLD_VERSION,geometryRevision:model.ROAD_GEOMETRY_REVISION,vehicle:game.index,bank:game.bank,game};
   await page.route('**/driving-accident-test',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><script>addEventListener("message",e=>{if(e.origin===location.origin&&e.data?.type==="trenerki-driving-ready")e.source.postMessage({type:"trenerki-driving-restore",mode:"journey",snapshot:${JSON.stringify(snapshot)}},location.origin)})</script><iframe src="/academy/driving-world.html?account=1"></iframe>`}));
   await page.goto(base+'/driving-accident-test',{waitUntil:'commit'});
   const af=page.frameLocator('iframe');await af.locator('#accident').waitFor({state:'visible'});
   for(const id of ['aid-0','aid-1','aid-2','aid-next','aid-question','aid-feedback'])assert.equal(await af.locator('#'+id).isVisible(),false,id+' hidden');
   await af.locator('#accident').waitFor({state:'hidden',timeout:20000});
   assert.equal(await af.locator('[data-key="gas"]').isEnabled(),true);
   assert.equal(await af.locator('#road-quiz').isVisible(),false);
   assert.ok(!errors.length,errors.join('; '));
  }
  await page.screenshot({path:'/tmp/trenerki-driving-'+width+'x'+height+(assisted?'-assisted':'')+'.png'});
  console.log('PASS: driving Canvas full stage, non-interactive HUD overlay, iframe '+width+'x'+height+', '+a.colors+' colours');
  await context.close();
 }
 // Restored real Canvas views of new streets, woodland and village fauna.
 for(const scene of ['district','forest','village']){
  const context=await browser.newContext({viewport:{width:390,height:700},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/driving-landscape-test',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><script>addEventListener('message',e=>{if(e.origin!==location.origin)return;if(e.data?.type==='trenerki-driving-save')window.lastDrivingSave=e.data.snapshot;if(e.data?.type!=='trenerki-driving-ready')return;const E=e.source.worldEngine(),g=E.fresh(),scene=${JSON.stringify(scene)};let r,d;if(scene==='district'){r=E.roads.find(r=>r.feature.settlement&&r.feature.district===0&&r.urban&&r.len>80);d=r.len/2;}else if(scene==='forest'){const h=E.hazards.find(h=>h.type==='wildlife'&&!h.domestic&&E.landAt(h.x,h.y)==='forest');r=h.r;d=Math.max(10,h.d-30);}else{r=E.roads.find(r=>r.feature.village===0&&r.feature.settlement&&r.len>90);d=r.len/2;}Object.assign(g,E.lane(r,1,d),{a:r.a});e.source.postMessage({type:'trenerki-driving-restore',mode:'journey',snapshot:{version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:g.index,bank:0,game:g}},location.origin)})</script><iframe src="/academy/driving-world.html?account=1"></iframe>`}));
  await page.goto(base+'/driving-landscape-test');const f=page.frameLocator('iframe');await f.locator('#road-quiz').waitFor({state:'visible'});await f.locator('#road-quiz-0').click();
  await f.locator('#settings-toggle').click();assert.equal(await f.locator('#turn-help').getAttribute('aria-pressed'),'true');await f.locator('#turn-help').click();assert.equal(await f.locator('#turn-help').getAttribute('aria-pressed'),'false');
  await f.locator('#settings-close').click();await f.locator('#map').waitFor({state:'visible'});assert.ok(!errors.length,errors.join('; '));
  await page.screenshot({path:'/tmp/trenerki-driving-'+scene+'.png'});console.log('PASS new Canvas landscape '+scene+' and optional turn help');await context.close();
 }
 // Drive through the full intersection with native input, then read the normal
 // account checkpoint to verify lane position after the driver releases steering.
 {
  const E=worldEngine({population:false});
  console.log('PASS full live turn traffic fixtures '+JSON.stringify(verifyTurnTraffic(worldEngine(),assert.ok)));
  const road=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(e=>!e.oneway).length>=4);
  for(const touch of [false,true]){
   const context=await browser.newContext({viewport:touch?{width:390,height:700}:{width:1150,height:740},hasTouch:touch,isMobile:touch});
   try{
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    // Seed only the wall-clock origin of this control test. The game's live
    // traffic, simulation clock, collision checks and native inputs still run.
    // A separate full-population fixture above exercises the conflicting rider.
    await page.addInitScript(value=>{const fixed=Date.parse(value);Date.now=()=>fixed;},turnFixtureTime);
    const g=E.fresh(),sign=touch?-1:1,out=E.turnExit(road,1,sign);
    Object.assign(g,E.lane(road,1,road.len-14),{a:road.a});
    const snap={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:g.index,bank:0,game:g};
    await page.route('**/driving-turn-test',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}iframe{width:100vw;height:100dvh;border:0}</style><script>addEventListener('message',e=>{if(e.origin!==location.origin)return;if(e.data.type==='trenerki-driving-ready')e.source.postMessage({type:'trenerki-driving-restore',mode:'journey',snapshot:${JSON.stringify(snap)}},location.origin);if(e.data.type==='trenerki-driving-save')window.lastSave=e.data.snapshot})</script><iframe src="/academy/driving-world.html?account=1"></iframe>`}));
    await page.goto(base+'/driving-turn-test',{waitUntil:'domcontentloaded'});
    const frame=page.frameLocator('iframe');await frame.locator('#road-quiz-0').click();
    const cdp=await context.newCDPSession(page);
    const controlPoint=async(key,id)=>{const b=await frame.locator('[data-key="'+key+'"]').boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id};};
    const gas=touch?await controlPoint('gas',1):null,turn=touch?await controlPoint('left',2):null;
    const contacts=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    if(touch)await contacts('touchStart',[gas]);
    else{await frame.locator('#map').click();await page.keyboard.down('ArrowUp');}
    await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>=6);
    if(touch){await contacts('touchStart',[gas,turn]);await page.waitForTimeout(130);await contacts('touchEnd',[turn]);assert.ok(await frame.locator('[data-key="gas"]').evaluate(b=>b.classList.contains('pressed')));}
    else await page.keyboard.down('ArrowRight');
    await frame.locator('#coach').filter({hasText:'Skręt na prawy pas'}).waitFor({state:'attached',timeout:6000});
    await page.waitForFunction(()=>!document.querySelector('iframe').contentDocument.querySelector('#coach').textContent.includes('Skręt na prawy pas'),null,{timeout:18000});
    await page.waitForTimeout(420);
    if(touch)await contacts('touchEnd',[]);else{await page.keyboard.up('ArrowRight');await page.keyboard.up('ArrowUp');}
    await page.evaluate(()=>{window.lastSave=null;document.querySelector('iframe').contentWindow.postMessage({type:'trenerki-driving-save-now',mode:'journey'},location.origin);});
    await page.waitForFunction(()=>window.lastSave?.game);
    const end=await page.evaluate(()=>window.lastSave.game),p=E.projection(out.r,end.x,end.y),side=p.side*out.dir;
    assert.ok(!end.accident&&!end.done&&end.dist>12&&side>0&&Math.abs(side-out.r.width*.25)<1.1&&Math.abs(E.ang(end.a-out.a))<.2,JSON.stringify({touch,side,a:end.a,dist:end.dist,worldT:end.worldT,accident:end.accident?.phase,victim:end.accident?.victim?.id,wreck:end.accident?.wreck?.id}));
    assert.deepEqual(errors,[]);
    console.log('PASS native '+(touch?'touch tap left':'held PC right')+' through intersection, signed lane offset '+side.toFixed(2)+' m');
   }finally{await context.close();}
  }
 }
}finally{await browser.close();}
