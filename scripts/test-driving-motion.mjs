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
// Keep supersampling on a capable device and verify that heavy load really
// reduces the backing buffer. Test the production helper, not a copy.
{
 const html=readFileSync('public/academy/driving-world.html','utf8');
 const start=html.indexOf(' function detailPixelRatio('),end=html.indexOf(' function resize(){',start);
 assert.ok(start>=0&&end>start);
 const [ratio,auto]=new Function(html.slice(start,end)+';return [detailPixelRatio,automaticPixelRatio];')();
 for(const [w,h,compact] of [[390,700,true],[1280,720,false],[1920,1080,false]]){
  for(const device of [1,2,3]){
   const idle=ratio(w,h,device,compact,0,false),medium=ratio(w,h,device,compact,1,false),high=ratio(w,h,device,compact,2,false),severe=ratio(w,h,device,compact,2,true);
   assert.ok(idle>=medium&&medium>=high&&high>=severe);
   assert.ok(severe*severe*w*h<=(compact?620000:2600000)+1);
   for(const pressure of [0,1,2])for(const constrained of [false,true]){
    const previousBudget=compact?(constrained?620000:pressure?920000:1400000):(constrained?2600000:pressure?3700000:5400000);
    const previousTarget=compact?Math.min(2.5,Math.max(1.65,device)):Math.min(2,Math.max(1.45,device));
    assert.equal(ratio(w,h,device,compact,pressure,constrained),Math.min(previousTarget,Math.sqrt(previousBudget/(w*h))),'retain published quality in every load tier');
   }
   assert.ok(idle>=1,'healthy display retains native pixel density');
   assert.equal(auto(w,h,device,compact,0,false),idle,'auto retains supersampling with headroom');
   const levels=[[0,false],[1,false],[2,false],[2,true]].map(([p,c])=>auto(w,h,device,compact,p,c));
   assert.ok(levels.every((v,i)=>v>0&&(!i||v<=levels[i-1])),'bounded progressive drop');
   const minPixels=compact?208000:410000;
   assert.ok(Math.abs(levels.at(-1)**2*w*h-minPixels)<1,'sustained pressure, automatic budget');
  }
 }
 const a=html.indexOf(' function nearestShadowLamps('),b=html.indexOf(' function draw(elapsed=1/60){',a);
 assert.ok(a>=0&&b>a);
 const nearest=new Function(html.slice(a,b)+';return nearestShadowLamps;')();
 let seed=72931;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const edges=[{hx:28,hy:0},{hx:0,hy:0},{hx:0,hy:1},{hx:0,hy:-1},{hx:0,hy:0},{hx:27.9999,hy:0}];
 for(let n=0;n<1000;n++){
  const lamps=Array.from({length:n%97},()=>({hx:(rnd()-.5)*120,hy:(rnd()-.5)*120}));if(n%2===0)lamps.push(...edges);
  const x=n%2===0?0:(rnd()-.5)*60,y=n%2===0?0:(rnd()-.5)*60;
  const expected=lamps.filter(l=>Math.hypot(l.hx-x,l.hy-y)<28).sort((a,b)=>Math.hypot(a.hx-x,a.hy-y)-Math.hypot(b.hx-x,b.hy-y)).slice(0,2);
  const actual=nearest(lamps,x,y);assert.equal(actual.length,expected.length);actual.forEach((l,i)=>assert.strictEqual(l,expected[i]));
 }
 console.log('PASS: adaptive pixel budgets and 1000 exact night lamp selections');
}
await import('./test-driving-view-reuse.mjs');
await import('./test-driving-vehicle-coverage.mjs');
await import('./test-driving-night-lighting.mjs');
await import('./test-driving-body-dynamics.mjs');
await import('./test-driving-steering-response.mjs');
await import('./test-driving-rider-pose.mjs');
await import('./test-driving-crash-response.mjs');
const browser=await chromium.launch({headless:true});
try{
 // Draw the actual production texture routine on identical clipped polygons,
 // with and without the row bounds. Compare every backing pixel and count
 // real Canvas fills at desktop and touch viewport pixel densities.
 {
  const html=readFileSync('public/academy/driving-world.html','utf8');
  const a=html.indexOf(' function grainClipRows('),b=html.indexOf(' function stoneGrain(',a);
  assert.ok(a>=0&&b>a);
  const results=[];
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:390,height:700}:{width:1280,height:720},deviceScaleFactor:mobile?1.65:1.45,isMobile:mobile,hasTouch:mobile});
   try{
    const page=await context.newPage();
    results.push(...await page.evaluate(({source,mobile})=>{
     const {grainClipRows,groundGrain}=new Function(source+';return {grainClipRows,groundGrain};')();
     const w=mobile?390:1280,h=mobile?700:720,dpr=mobile?1.65:1.45;
     const tile=document.createElement('canvas');tile.width=tile.height=32;
     const t=tile.getContext('2d');
     for(let y=0;y<32;y++)for(let x=0;x<32;x++){t.fillStyle='rgba('+((x*31+y*13)%256)+','+((x*7+y*19)%256)+',120,.55)';t.fillRect(x,y,1,1);}
     const out=[];
     for(const yaw of [-.4,.7])for(const [lo,hi] of [[.54,.61],[.81,.92],[.05,.15]]){
      const poly=[[w*.1,h*lo],[w*.7,h*lo+.3],[w*.8,h*hi],[w*.2,h*hi-.5]];
      const draw=rows=>{
       const canvas=document.createElement('canvas');canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
       const c=canvas.getContext('2d',{willReadFrequently:true});c.fillStyle='#706c60';c.fillRect(0,0,canvas.width,canvas.height);
       c.setTransform(dpr,0,0,dpr,0,0);c.beginPath();poly.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
       let fills=0;const fill=c.fill.bind(c);c.fill=(...args)=>{fills++;return fill(...args);};
       groundGrain(c,{depthCos:.9,depthSin:.43,eye:{x:14200,y:22450,z:3.1}},yaw,w,h,dpr,c.createPattern(tile,'repeat'),80,rows);
       return {pixels:c.getImageData(0,0,canvas.width,canvas.height).data,fills};
      };
      const previous=draw(null),next=draw(grainClipRows(poly,dpr));let differences=0;
      for(let i=0;i<previous.pixels.length;i++)if(previous.pixels[i]!==next.pixels[i])differences++;
      out.push({mobile,yaw,lo,hi,differences,before:previous.fills,after:next.fills});
     }
     return out;
    },{source:html.slice(a,b),mobile}));
   }finally{await context.close();}
  }
  for(const result of results){assert.equal(result.differences,0,JSON.stringify(result));assert.ok(result.after<result.before,JSON.stringify(result));}
  console.log('PASS clipped paving pixel equivalence on desktop and touch '+JSON.stringify(results));
 }

 // Exercise the actual asphalt pass with multiple projected road ribbons.
 // Compare the previous unrestricted texture bands, including wear paths,
 // against the bounded implementation at identical backing resolutions.
 {
  const html=readFileSync('public/academy/driving-world.html','utf8');
  const a=html.indexOf(' function grainClipRows('),b=html.indexOf(' function stoneGrain(',a);
  const c=html.indexOf(' function roadFinish('),d=html.indexOf(' // All quality levels',c);
  assert.ok(a>=0&&b>a&&c>=0&&d>c);
  const source=html.slice(a,b)+html.slice(c,d);
  const needle='pattern,80,grainClipRows(clipPoints,dpr)';
  assert.equal(source.split(needle).length,2);
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:390,height:700}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});
   try{
    const page=await context.newPage();
    const results=await page.evaluate(({source,needle,mobile})=>{
     const w=mobile?390:1280,h=mobile?700:720,dpr=mobile?1.65:1.45;
     const E={projection:r=>({dist:0,u:r.len*.5})};
     const build=s=>new Function('E','streetMaterials',s+';return roadFinish;');
     const before=build(source.replace(needle,'pattern,80')),after=build(source);
     const tile=document.createElement('canvas');tile.width=tile.height=32;
     const t=tile.getContext('2d');
     for(let y=0;y<32;y++)for(let x=0;x<32;x++){t.fillStyle='rgba('+((x*31+y*13)%256)+','+((x*7+y*19)%256)+',120,.55)';t.fillRect(x,y,1,1);}
     const roads=[0,1].map(i=>({A:{x:i*22,y:i*9},dx:1,dy:0,len:18,width:7,feature:{},tag:{}}));
     const out=[];
     for(const [lo,hi] of [[.54,.61],[.81,.92],[.05,.15]])for(const wet of [0,.6]){
      const camera={depthCos:.9,depthSin:.43,eye:{x:14200,y:22450,z:3.1},groundPolygon:points=>points.map(([x,y])=>[w*(.1+x/55),h*(lo+(hi-lo)*y/15)])};
      const draw=factory=>{
       const canvas=document.createElement('canvas');canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
       const c=canvas.getContext('2d',{willReadFrequently:true});c.fillStyle='#706c60';c.fillRect(0,0,canvas.width,canvas.height);
       c.setTransform(dpr,0,0,dpr,0,0);
       let fills=0;const fill=c.fill.bind(c);c.fill=(...args)=>{fills++;return fill(...args);};
       factory(E,{grain:c.createPattern(tile,'repeat')})(c,camera,.4,w,h,dpr,roads,wet);
       return {pixels:c.getImageData(0,0,canvas.width,canvas.height).data,fills};
      };
      const old=draw(before),next=draw(after);let differences=0;
      for(let i=0;i<old.pixels.length;i++)if(old.pixels[i]!==next.pixels[i])differences++;
      out.push({mobile,lo,hi,wet,differences,before:old.fills,after:next.fills});
     }
     return out;
    },{source,needle,mobile});
    for(const result of results){assert.equal(result.differences,0,JSON.stringify(result));assert.ok(result.after<result.before,JSON.stringify(result));}
    console.log('PASS asphalt clip equivalence '+JSON.stringify(results));
   }finally{await context.close();}
  }
 }

 // Compare the production raster with the previous empty-row traversal.
 // Run the same clipped pedestrian and occluder geometry at both viewports.
 {
  const html=readFileSync('public/academy/driving-world.html','utf8');
  const a=html.indexOf(' function citizenRaster('),b=html.indexOf(' let citizenSurface=',a);
  assert.ok(a>=0&&b>a);
  const source=html.slice(a,b),guard='    if(x0>x1||y0>y1)return;';
  assert.ok(source.includes(guard));
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:390,height:700}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});
   try{
    const page=await context.newPage();
    const result=await page.evaluate(({source,guard,mobile})=>{
     const old=new Function(source.replace(guard,'')+';return citizenRaster;')(),next=new Function(source+';return citizenRaster;')();
     let seed=20261215;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
     const [w,h]=mobile?[80,112]:[192,320];
     let tests=0,triangles=0,differences=0,depthDifferences=0;
     for(let n=0;n<24;n++){
      const rect={x:200,y:180,w:100,h:160},faces=[];
      for(let i=0;i<220;i++){
       const cx=i%3===0?-800:i%3===1?1200:rect.x+rnd()*rect.w,cy=rect.y+rnd()*rect.h;
       faces.push({points:Array.from({length:3},()=>[cx+(rnd()-.5)*300,cy+(rnd()-.5)*400,.02+rnd()*.3]),color:i%2?'#a47b5c':'#263a4c',occluder:i%4===0});
      }
      const p=new Uint8ClampedArray(w*h*4),q=new Uint8ClampedArray(w*h*4),d=new Float32Array(w*h),e=new Float32Array(w*h);
      old(faces,rect,w,h,p,d);next(faces,rect,w,h,q,e);
      for(let i=0;i<p.length;i++)if(p[i]!==q[i])differences++;
      for(let i=0;i<d.length;i++)if(d[i]!==e[i])depthDifferences++;
      tests++;triangles+=faces.length;
     }
     return {mobile,tests,triangles,differences,depthDifferences};
    },{source,guard,mobile});
    assert.equal(result.differences,0,JSON.stringify(result));assert.equal(result.depthDifferences,0,JSON.stringify(result));
    console.log('PASS clipped pedestrian raster equivalence '+JSON.stringify(result));
   }finally{await context.close();}
  }
  const aClock=html.indexOf(' function roadQuizFeedbackVisible('),bClock=html.indexOf(' function roadQuizHud(){',aClock);
  assert.ok(aClock>=0&&bClock>aClock);
  const visible=new Function(html.slice(aClock,bClock)+';return roadQuizFeedbackVisible;')();
  for(const duration of [5000,8000]){
   const result={untilMs:100+duration};
   assert.equal(visible(result,null,false,100+duration-1),true);
   assert.equal(visible(result,null,false,100+duration),false);
   assert.equal(visible(result,{},false,100),false);
   assert.equal(visible(result,null,true,100),false);
  }
  assert.equal(visible(null,null,false,100),false);
  console.log('PASS transient road feedback uses monotonic UI time');
 }
 for(const width of [1280,390])for(const version of ['reported','fixed']){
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
   let file='public'+u.pathname,body=version==='reported'?git('show',before+':'+file):readFileSync(file);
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
  if(version==='fixed'){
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
  const gas=mobile?await finger('gas',1):null,right=mobile?await finger('right',2):null;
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
  const summary={version,width,frames:frames.length,meters:frames.at(-1)?.[2],kmh:Math.max(...frames.map(f=>f[3]))*3.6,steering:Math.max(...frames.map(f=>Math.abs(f[4]-frames[0][4]))),rain:frames[0]?.[7],fps:Math.round(10000*times.length/(frames.at(-1)[1]-frames[0][1]))/10,p50:p(.5),p95:p(.95),max:p(1),over100:times.filter(n=>n>=100).length,over250:times.filter(n=>n>=250).length,levels:[...new Set(frames.map(f=>f[5]))]};
  console.log('NIGHT MOTION '+JSON.stringify(summary));
  assert.ok(summary.meters>=39&&summary.kmh>20&&summary.steering>.0001);
  assert.ok(frames.every(f=>f[8]==='ok'));
  await page.screenshot({path:'/tmp/trenerki-driving-motion-'+version+'-'+width+'.png'});
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close();}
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

// The actual shared surface policy must not alternate between main and mirrors.
// Projection coordinates remain local to the mirror; surfaceDpr is only the
// main scene's backing ratio, not a second scale applied to mirror pixels.
{
 const renderer=readFileSync('public/academy/driving-authored-renderer.js','utf8');
 const expression=renderer.match(/const surface=(env\.pressure[^;]+);/);
 assert.ok(expression,'shared vehicle buffer policy');
 const side=new Function('env','return '+expression[1]);
 for(const pressure of [0,1,2])for(const dpr of [.55,1,1.45,2]){
  const main={pressure,dpr},mirror={pressure,mirror:true,surfaceDpr:dpr};
  assert.equal(side(main),side(mirror),'no GL surface reallocation at mirror transition');
  assert.equal(side(main),pressure&&dpr<=1?224:512);
  assert.equal(side({...main,preview:true}),512,'garage keeps high resolution');
 }
 console.log('PASS shared GL buffer policy: main, mirrors and garage');
}


 // A high-load direct frame must never composite a detached stale buffer.
 {
  const html=readFileSync('public/academy/driving-world.html','utf8');
  const a=html.indexOf(' function softenDistance('),b=html.indexOf(' function terrainRelief(',a);
  assert.ok(a>=0&&b>a);
  const calls=[],brush={canvas:{width:59,height:15},drawImage:(...args)=>calls.push(['sample',...args])};
  const soften=new Function('streetMaterials','streetSurface',html.slice(a,b)+';return softenDistance;')({},()=>brush);
  const frame={width:100,height:100},ctx={canvas:{width:100,height:100},save(){},restore(){},setTransform(){},drawImage:(...args)=>calls.push(['paint',...args])};
  soften(ctx,frame,{horizon:30},1,1);
  assert.equal(calls.length,0,'direct renderer cannot sample stale detached buffer');
  ctx.canvas=frame;
  soften(ctx,frame,{horizon:30},1,1);
  assert.equal(calls.length,2,'buffered renderer retains its distant atmospheric sampling');
  assert.equal(calls[0][1],frame);
  console.log('PASS direct frame avoids stale distant pixels; buffered atmosphere retained');
 }
