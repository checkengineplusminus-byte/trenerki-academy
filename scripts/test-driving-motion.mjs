// Compare the reported night-time release with the candidate. Intercept only
// local test pages, using the same seed, device and driving controls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';

const before='f9c4fa8734124f9a4aa1bed6db2c1e714ec02f4a',host='http://127.0.0.1:8787';
const git=(...args)=>execFileSync('git',args,{maxBuffer:8*1024*1024});
try{git('cat-file','-e',before+'^{commit}');}catch{git('fetch','--no-tags','--depth=1','origin',before);}
const source=readFileSync('public/academy/driving-world-engine.js','utf8');
const anchor='return {GAME_LICENCE_POINTS,drivingLicence,';
assert.equal(source.split(anchor).length,2);
const fixture=source.replace(anchor,'return {depotLegs,GAME_LICENCE_POINTS,drivingLicence,');
assert.notEqual(fixture,source);
const E=new Function(fixture+';return worldEngine({population:false})')();
let legs=0;
for(const [i,warehouse] of E.warehouses.entries()){
 const r=E.roads[warehouse.dockRoad],end=E.gpsSiteTarget(E.warehouses[(i+1)%4].id,E.truckIndex);
 const expected=E.gpsPlan({r,dir:1,u:r.len/2},end,E.truckIndex).legs.map(({after,...leg})=>leg);
 assert.deepEqual(E.depotLegs(i,r,end),expected);
 assert.equal(E.depotLegs(i,r,{...end,road:r.id}),null);
 legs+=expected.length;
}
let people=0;
for(const [i,r] of E.roads.entries())if(i%137===0){
 const g={...E.lane(r,1,r.len/2),worldT:123.4+i};
 const all=E.walkersNear(g,170,true);people+=all.length;
 assert.equal(all.some(p=>p.crossing||p.entering),false);
 const marked=E.nearby(g,170).map(c=>E.ped(c,g.worldT));
 assert.deepEqual(E.crossingPeopleNear(g,170,true),marked);
}
console.log('PASS depot legs and separate pedestrian streams',legs,people);
const preceding='c64f8c6c86b95c65d96ada09b6124639b96b8f87';
try{git('cat-file','-e',preceding+'^{commit}');}catch{git('fetch','--no-tags','--depth=1','origin',preceding);}
{
 const html=readFileSync('public/academy/driving-world.html','utf8');
 const start=html.indexOf(' function nearestShadowLamps('),end=html.indexOf(' function draw(elapsed=1/60){',start);
 assert.ok(start>=0&&end>start);
 const nearest=new Function(html.slice(start,end)+';return nearestShadowLamps;')();
 const reference=(lamps,x,y)=>lamps.filter(l=>Math.hypot(l.hx-x,l.hy-y)<28).sort((a,b)=>Math.hypot(a.hx-x,a.hy-y)-Math.hypot(b.hx-x,b.hy-y)).slice(0,2);
 let seed=72931;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const edges=[{hx:28,hy:0},{hx:0,hy:0},{hx:0,hy:1},{hx:0,hy:-1},{hx:0,hy:0},{hx:27.9999,hy:0}];
 for(let n=0;n<1000;n++){
  const lamps=Array.from({length:n%97},()=>({hx:(rnd()-.5)*120,hy:(rnd()-.5)*120}));if(n%2===0)lamps.push(...edges);
  const x=n%2===0?0:(rnd()-.5)*60,y=n%2===0?0:(rnd()-.5)*60;
  const actual=nearest(lamps,x,y),expected=reference(lamps,x,y);
  assert.equal(actual.length,expected.length);actual.forEach((l,i)=>assert.strictEqual(l,expected[i]));
 }
 console.log('PASS 1000 exact lamp selection fixtures');
}
const browser=await chromium.launch({headless:true});
const adjacentReports=[];
try{
 for(const width of [1280,390])for(const [version,repeat] of [['reported',0],['fixed',0],['adjacent',0],['candidate',0],['candidate',1],['adjacent',1]]){
  const mobile=width===390;
  const context=await browser.newContext({viewport:{width,height:760},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,timezoneId:'Europe/Warsaw',serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Driving 3D render failed'))errors.push(m.text());});
  await context.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-13T17:12:00Z');let seed=1987;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==host)return route.abort();
   if(!/^\/academy\/driving-[a-z-]+\.(js|html)$/.test(u.pathname))return route.continue();
   let file='public'+u.pathname,body=version==='reported'?git('show',before+':'+file):version==='adjacent'?git('show',preceding+':'+file):readFileSync(file);
   if(file.endsWith('.html')){
    const stamp='  const spent=Math.max(0,nowMs()-frameStart);';
    body=body.toString().replace(stamp,stamp+`
    if(window.driveFrames&&running&&g.v>0)window.driveFrames.push([t,performance.now(),g.dist,g.v,g.a,canvas.dataset.motion,spent,weather.rain,canvas.dataset.render]);
    `);
   }
   return route.fulfill({body,contentType:file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript'});
  });
  await page.goto(host+'/academy/driving-world.html',{waitUntil:'domcontentloaded',timeout:100000});
  await page.locator('#road-quiz-0').click({timeout:90000});
  if(version!=='reported'){
   await page.locator('#settings-toggle').click();
   const button=page.locator('#drive-performance');
   await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
   await page.locator('#settings-close').click();
   await page.waitForFunction(()=>document.querySelector('#map').dataset.motion==='2'&&document.querySelector('#map').dataset.roadBackend==='canvas');
   assert.equal(await page.evaluate(()=>localStorage.getItem('trenerki-driving-smooth-v1')),'on');
   await page.locator('#settings-toggle').click();await button.click();assert.equal(await button.getAttribute('aria-pressed'),'false');
   await page.locator('#settings-close').click();
  }
  await page.locator('#map').click();
  await page.evaluate(()=>window.driveFrames=[]);
  const cdp=mobile?await context.newCDPSession(page):null;
  const finger=async (name,id)=>{const b=await page.locator('[data-key="'+name+'"]').boundingBox();assert.ok(b);return {x:b.x+b.width/2,y:b.y+b.height/2,id};};
  const gas=await finger('gas',1),right=await finger('right',2);
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  let contact=mobile;
  if(mobile)await touch('touchStart',[gas]);else await page.keyboard.down('ArrowUp');
  try{
   await page.waitForFunction(()=>window.driveFrames?.at(-1)?.[2]>=39,null,{timeout:60000});
   if(mobile)await touch('touchStart',[gas,right]);else await page.keyboard.down('ArrowRight');
   await page.waitForTimeout(200);
   if(mobile){await touch('touchEnd',[]);contact=false;}else await page.keyboard.up('ArrowRight');
   await page.waitForTimeout(1100);
  }finally{if(contact)await touch('touchEnd',[]);if(!mobile)await page.keyboard.up('ArrowUp');}
  const frames=await page.evaluate(()=>window.driveFrames),times=frames.slice(1).map((f,i)=>f[1]-frames[i][1]).sort((a,b)=>a-b);
  const p=q=>Number(times[Math.floor((times.length-1)*q)].toFixed(1));
  const summary={version,width,repeat,frames:frames.length,meters:frames.at(-1)?.[2],kmh:Math.max(...frames.map(f=>f[3]))*3.6,steering:Math.max(...frames.map(f=>Math.abs(f[4]-frames[0][4]))),rain:frames[0]?.[7],fps:Math.round(10000*times.length/(frames.at(-1)[1]-frames[0][1]))/10,p50:p(.5),p95:p(.95),max:p(1),over100:times.filter(n=>n>=100).length,over250:times.filter(n=>n>=250).length,levels:[...new Set(frames.map(f=>f[5]))]};
  console.log('NIGHT MOTION '+JSON.stringify(summary));
  if(version==='adjacent'||version==='candidate')adjacentReports.push(summary);
  assert.ok(summary.meters>=39&&summary.kmh>20&&summary.steering>.0001);
  assert.ok(frames.every(f=>f[8]==='ok'));
  await page.screenshot({path:'/tmp/trenerki-driving-motion-'+version+'-'+width+'-'+repeat+'.png'});
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close();}
for(const width of [1280,390]){
 const old=adjacentReports.filter(r=>r.width===width&&r.version==='adjacent'),next=adjacentReports.filter(r=>r.width===width&&r.version==='candidate');
 assert.equal(old.length,2);assert.equal(next.length,2);
 const mean=(rows,key)=>rows.reduce((a,r)=>a+r[key],0)/rows.length;
 const baselineFps=mean(old,'fps'),candidateFps=mean(next,'fps'),baselineP95=mean(old,'p95'),candidateP95=mean(next,'p95'),baselinePauses=mean(old,'over100'),candidatePauses=mean(next,'over100');
 console.log('NIGHT ADJACENT AB '+JSON.stringify({preceding,width,baselineFps,candidateFps,baselineP95,candidateP95,baselinePauses,candidatePauses}));
 assert.ok(candidateFps>=baselineFps&&candidateP95<=baselineP95&&candidatePauses<=baselinePauses,'adjacent release comparison did not pass at '+width+' px');
}
// Replay the parking rows where a drive used to slow down after 300 m.
// Count real mesh refreshes, including screen edges, at a fixed 20 Hz.
// Unlike a wall-clock FPS gate, this is deterministic on a shared runner.
{
 const html=readFileSync('public/academy/driving-world.html','utf8');
 const chase=new Function(html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' // Batch the road surface'))+';return chaseCamera;')();
 const renderer=readFileSync('public/academy/driving-authored-renderer.js','utf8'),root={DrivingAuthoredMesh:{}};
 new Function('globalThis',renderer.replace('status,draw,projection,wheelRoll};','status,draw,projection,wheelRoll,motionViewKey};'))(root);
 const R=root.DrivingAuthoredRenderer,cars=E.parkedNear(14002.5,22110,250,{});
 for(const [w,h] of [[1920,970],[390,700]]){
  const mobile=w<800,dpr=Math.sqrt((mobile?123000:196000)/(w*h)),yaw=-Math.PI/2;
  const cache=new Set();let visible=0,updates=0,edges=0;
  for(let frame=0;frame<160;frame++){
   const camera=chase(14002.5,22165-frame*50/3.6/20,yaw,w,h,1,E.vehicle(E.defaultVehicle),0,mobile);
   const env={camera,ctx:{canvas:{width:w*dpr,height:h*dpr}},P:camera.project,yaw,ambient:.8,pressure:2,dpr,quality:0,indicators:[0,0]};
   for(const actor of cars){
    const {x,y,a,color}=actor;
    if(Math.hypot(x-camera.x,y-camera.y)>99)continue;
    const m=E.classicProfile(actor.model),L=E.actorLength(actor),W=E.actorWidth(actor),q=R.projection(env,x,y,a,L,W,m.height,actor);
    if(!q)continue;
    visible++;
    const key=(e,car=actor,own=false)=>R.motionViewKey(e,q,x,y,a,m,L,W,m.height,color,own,car);
    const k=key(env);
    if(!k||!cache.has(k))updates++;
    if(k){if(!cache.has(k)&&cache.size>=96)cache.delete(cache.values().next().value);cache.add(k);}
    if(q.complete&&(q.x<0||q.x+q.w>w)){
     if(!edges++){
      assert.ok(k);
      assert.equal(key(env,actor,true),null);
      assert.equal(key(env,{...actor,crashed:true}),null);
      assert.equal(key(env,{...actor,damage:{severity:.6}}),null);
      assert.notEqual(key({...env,indicators:[1,0]}),k);
      assert.notEqual(key({...env,mirror:true,mirrorSide:1}),k);
     }
    }
   }
  }
  assert.ok(visible>800&&edges>0&&updates<visible*.2,JSON.stringify({w,visible,edges,updates}));
  console.log('PASS parked model reuse and invalidation',w,visible,edges,updates);
 }
}
