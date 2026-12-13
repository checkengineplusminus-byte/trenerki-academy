import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const origin=process.env.QUEUE_PREVIEW==='1'?'http://127.0.0.1:8787':'https://trenerki.com';
const sourceDir=process.env.DRIVE_SOURCE_DIR;
assert.ok(sourceDir,'DRIVE_SOURCE_DIR must identify the verified production source checkout');
const sourceFiles=['driving-world.html','driving-world-engine.js','driving-authored-mesh.js','driving-authored-renderer.js','driving-world-gpu.js'];
const digest=createHash('sha256');
for(const [i,file] of sourceFiles.entries()){if(i)digest.update('\0');digest.update(readFileSync(join(sourceDir,file)));}
const expected=digest.digest('hex');
const manifest=process.env.QUEUE_PREVIEW==='1'?{path:'/academy/driving-world.html',sourceHash:expected}:await (async()=>{
const res=await fetch(origin+'/academy/driving-release.json?qa='+Date.now(),{cache:'no-store'});
assert.equal(res.status,200);
const manifest=await res.json();
assert.equal(manifest.sourceHash,expected);
assert.match(manifest.path,/^\/academy\/driving-world\.[a-f0-9]{12}\.html$/);
 return manifest;
})();
const scenario=process.argv[2],fullHD=scenario.startsWith('fullhd'),mobile=scenario.startsWith('mobile'),profileMode=process.argv.includes('--profile'),copyMode=process.argv.includes('--copies');
const stress=process.env.QA_PREVIEW==='1';
const viewport=fullHD?{width:1920,height:1080}:stress?(mobile?{width:390,height:844}:{width:1920,height:1080}):mobile?{width:390,height:760}:{width:1280,height:760};

import {createRequire} from 'node:module';
function westRoad(){
 const E=new Function('require',readFileSync(join(sourceDir,'driving-world-engine.js'),'utf8')+'\nreturn worldEngine({population:false})')(createRequire(new URL('../public/academy/main.js',import.meta.url)));
 const t=Date.now()/1000;
 const loads=[["tarpan",384,-1,54,72],["zuk",384,-1,11,30],["jelcz",14471,1,14,270]].map(([model,road,dir,center,departed],i)=>{  const spec=E.classicProfile(model),r=E.roads[road],offset=dir<0?2.7:-2.7,p=E.lane(r,dir,center,offset),a=E.ang(r.a+(dir<0?Math.PI:0)),id="tow-sample-"+i,heavy=i===2;  const wreck={...E.orientedPoint(p.x,p.y,a,-11),a,kind:"car",road,model,id,dir,length:spec.length,width:spec.width,frontExtent:spec.length/2,damage:{severity:.44,side:1}};  return {id,heavy,wreck,at:t-40,lastAt:t,elapsed:31,departed,plan:{road,dir,center,offset,x:p.x,y:p.y,a,reverse:3,flip:heavy}}; }); 
 if(queued){
  const r=E.roads[14468],start=E.projection(r,13009,22119).u;
  const front={id:"qa-van",kind:"car",model:"zuk",road:r.id,dir:1,d:start-26,v:1.8,wait:0,color:"#345b42"};
  const follower={...front,id:"qa-car",model:"syrena",d:front.d-9,color:"#ac8735"};
  const p=E.lane(r,-1,r.len-start,-r.width*.25);
  const nearTraffic=E.nearbyTrafficSave({traffic:[front,follower]});
  return {version:1,bank:0,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:7,zoom:4,
   game:{x:p.x,y:p.y,a:E.ang(r.a+Math.PI),dist:0,t:70,worldT:t,nearTraffic,npcRecovery:loads,wrongFlag:true,
    events:[{msg:"Jazda lewym pasem bez bezpiecznego wyprzedzania",hint:"",roadPenalty:25}]}};
 }
 return {version:1,bank:0,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:7,zoom:4,
    game:{x:13009,y:22119,a:-1.94,dist:0,t:70,damage:{severity:.44,side:1},npcRecovery:loads}};
}
const rate=Number(process.env.QUEUE_RATE||6),queued=process.argv[3]==='queue',west=queued||process.argv[3]==='west';
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport,deviceScaleFactor:west?(mobile?3:1.25):1,isMobile:mobile,hasTouch:mobile});
 // Separate diagnostic run only: measure synchronous Canvas copy calls without
 // modifying production assets, the existing baseline, or the CPU profile.
 if(copyMode)await context.addInitScript(()=>{
  const kinds=new WeakMap(),groups=new Map(),proto=HTMLCanvasElement.prototype;
  const get=proto.getContext;
  proto.getContext=function(type,...args){const result=get.call(this,type,...args);if(result)kinds.set(this,type);return result;};
  const cp=CanvasRenderingContext2D.prototype,draw=cp.drawImage;
  let active=false;
  window.__copyQA={start(){groups.clear();active=true;},stop(){active=false;return Array.from(groups,([path,data])=>({path,...data}));}};
  cp.drawImage=function(source,...args){
   if(!active)return draw.call(this,source,...args);
   const target=this.canvas,kind=kinds.get(source)||source?.constructor?.name||'unknown';
   const dest=target.id||'offscreen-'+target.width+'x'+target.height,key=kind+' -> '+dest;
   const sw=args.length===8?args[2]:source.width||source.videoWidth||0,sh=args.length===8?args[3]:source.height||source.videoHeight||0;
   const dw=args.length===8?args[6]:args.length===4?args[2]:sw,dh=args.length===8?args[7]:args.length===4?args[3]:sh;
   let row=groups.get(key);if(!row){row={calls:0,sourcePixels:0,targetPixels:0,syncMs:0,maxMs:0};groups.set(key,row);}
   const begin=performance.now();const result=draw.call(this,source,...args),ms=performance.now()-begin;
   row.calls++;row.sourcePixels+=Math.abs(sw*sh);row.targetPixels+=Math.abs(dw*dh);row.syncMs+=ms;row.maxMs=Math.max(row.maxMs,ms);
   return result;
  };
 });
 const preset=process.argv[3]==="smooth";
 if(preset)await context.addInitScript(()=>{localStorage.setItem("trenerki-driving-smooth-v1","on");});
 if(scenario.endsWith('-traffic'))await context.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-13T19:15:21Z');});
 if(stress||scenario.endsWith('-rain'))await context.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-13T17:30:00Z');let seed=12;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
 const page=await context.newPage(),errors=[];
 if(west)await page.addInitScript(sample=>{if(window===window.top)window.initialSample=sample;},westRoad());
 page.on('pageerror',e=>errors.push(e.message));
 // Only the synthetic account host is intercepted. All game resources and
 // the immutable HTML itself are fetched directly from public production.
 await page.route(origin+'/__drive_live_qa__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}</style><script>addEventListener("message",e=>{if(e.origin!==location.origin||e.source!==document.querySelector("iframe").contentWindow)return;if(e.data?.type==="trenerki-driving-ready")e.source.postMessage({type:"trenerki-driving-restore",mode:"journey",snapshot:window.resumeDrivingSave||window.initialSample||null},location.origin);if(window.resumeDrivingSave&&e.data?.type==="trenerki-driving-ready")window.resumeAccepted=true;if(e.data?.type==="trenerki-driving-save")window.lastDrivingSave=e.data.snapshot,(window.autosaves??=[]).push([performance.now(),e.data.snapshot.game?.dist])})</script><iframe src="'+manifest.path+'?account=1"></iframe>'}));
 await page.goto(origin+'/__drive_live_qa__',{waitUntil:'domcontentloaded',timeout:60000});
 const f=page.frameLocator('iframe');
 await f.locator('#map-state').waitFor({state:'hidden',timeout:90000});
 await f.locator('#road-quiz-0').click({timeout:90000});
 await f.locator('#road-quiz').waitFor({state:'hidden',timeout:60000});
 const canvas=f.locator('#map'),gas=f.locator('[data-key="gas"]');
 await canvas.waitFor({state:'visible'});
 await f.locator('#mirrors').waitFor({state:'visible'});
 await gas.waitFor({state:'visible'});
 assert.equal(await gas.isEnabled(),true);
 const pose=()=>f.locator('#driving-minimap').evaluate(el=>({x:Number(el.dataset.x),y:Number(el.dataset.y)}));
 if(west){
   const savedPose=await pose();
   assert.equal(await f.locator('#zoom').getAttribute('data-level'),'5/5');
   if(!queued)assert.ok(Math.hypot(savedPose.x-13009,savedPose.y-22119)<.02);
   else{
    await f.locator('#alert').filter({hasText:/Stoisz na lewym pasie/}).waitFor({timeout:15000});
    const fits=await f.locator('#alert').evaluate(el=>{
     const a=el.getBoundingClientRect(),box=el.closest('#hud-feedback').getBoundingClientRect();
     return a.top>=box.top-1&&a.bottom<=box.bottom+1&&el.scrollWidth<=el.clientWidth+1;
    });
    assert.ok(fits,'warning must be fully readable');
    console.log('NOTICE PASS',await f.locator('#alert').textContent(),rate);
    const cpu=await context.newCDPSession(page);
    await cpu.send('Emulation.setCPUThrottlingRate',{rate});
    await page.waitForTimeout(3500);
   }
   await page.waitForTimeout(1800);
 }
 if(stress){
  const session=await context.newCDPSession(page);
  if(preset){for(let i=0;i<5&&await f.locator('#zoom').getAttribute('data-level')!=='5/5';i++)await f.locator(mobile?'#zoom':'#drive-zoom-plus').click();assert.equal(await f.locator('#zoom').getAttribute('data-level'),'5/5');}
  await session.send('Emulation.setCPUThrottlingRate',{rate:1.7});
 }
 await page.evaluate(()=>{window.autosaves=[]});
 const before=await pose();assert.ok(Number.isFinite(before.x)&&Number.isFinite(before.y));
 await canvas.evaluate(c=>{
  window.__copyQA?.start();
  const qa=window.__publicQA={frames:[],raf:[],speed:[],errors:0,start:performance.now(),stopped:false};
  qa.observed=[];if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
   const frames=new PerformanceObserver(list=>{for(const f of list.getEntries())if(f.duration>90)qa.observed.push({time:Math.round(f.startTime-qa.start),duration:Math.round(f.duration),scripts:f.scripts?.map(s=>[s.invokerType,s.sourceCharPosition,Math.round(s.duration),Math.round(s.forcedStyleAndLayoutDuration)])});});
   frames.observe({type:'long-animation-frame'});
  }
  const observer=new MutationObserver(records=>{for(const m of records)if(m.attributeName==='data-camera'&&c.dataset.render==='ok')qa.frames.push(performance.now());else if(m.attributeName==='data-render'&&c.dataset.render!=='ok')qa.errors++;});
  observer.observe(c,{attributes:true,attributeFilter:['data-render','data-camera']});
  function sample(t){if(qa.stopped)return;qa.raf.push(t);qa.speed.push(Number(document.getElementById('speed').textContent)||0);requestAnimationFrame(sample);}
  requestAnimationFrame(sample);qa.stop=()=>{qa.stopped=true;observer.disconnect();qa.end=performance.now();};
 });
 const profiler=profileMode?await context.newCDPSession(page):null;
 if(profiler){await profiler.send('Profiler.enable');await profiler.send('Profiler.setSamplingInterval',{interval:2000});await profiler.send('Profiler.start');}
 let cdp;
 try{
  if(mobile){cdp=await context.newCDPSession(page);const b=await gas.boundingBox();assert.ok(b);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:1}]});}
  else{await canvas.click();await page.keyboard.down('ArrowUp');}
  await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>=6,{},{timeout:60000});
  if(queued){
   // End the input with space to coast. Never require the car to accelerate into the obstacle.
   await page.waitForFunction(before=>{
    const a=document.querySelector('iframe').contentDocument.querySelector('#driving-minimap').dataset;
    return Math.hypot(Number(a.x)-before.x,Number(a.y)-before.y)>=3.15;
   },before,{timeout:15000});
  }else await page.waitForTimeout(west?3900:preset?5500:25500);
  if(preset){
   if(mobile){
    const g=await gas.boundingBox(),s=await f.locator('[data-key="right"]').boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:g.x+g.width/2,y:g.y+g.height/2,id:1},{x:s.x+s.width/2,y:s.y+s.height/2,id:2}]});
    await page.waitForTimeout(180);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});cdp=null;
   }else{await page.keyboard.down('ArrowRight');await page.waitForTimeout(180);await page.keyboard.up('ArrowRight');}
   await page.waitForTimeout(800);
  }
 }finally{
  if(mobile&&cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  if(!mobile)await page.keyboard.up('ArrowUp');
 }
 if(profiler){
  const {profile}=await profiler.send('Profiler.stop');
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),parents=new Map(),self=new Map(),inclusive=new Map(),imageStacks=new Map();
  for(const n of profile.nodes)for(const child of n.children||[])parents.set(child,n.id);
  const add=(map,key,weight)=>map.set(key,(map.get(key)||0)+weight);
  const key=id=>{const f=nodes.get(id)?.callFrame;return f?(f.functionName||'(anonymous)')+' @ '+(f.url||'(native)')+':'+(f.lineNumber+1)+':'+(f.columnNumber+1):'(unknown)';};
  let sampled=0;
  for(let i=0;i<(profile.samples||[]).length;i++){
   const id=profile.samples[i],weight=profile.timeDeltas?.[i]||2000;sampled+=weight;add(self,key(id),weight);
   const seen=new Set();for(let n=id;n!==undefined;n=parents.get(n)){const k=key(n);if(!seen.has(k)){seen.add(k);add(inclusive,k,weight);}}
   // Attribute sampled native Canvas copies to their nearest distinct JS callers.
   // Column offsets distinguish functions on the same minified production line.
   const fn=nodes.get(id)?.callFrame?.functionName;
   if(fn==='drawImage'){
    const callers=[];for(let n=parents.get(id);n!==undefined&&callers.length<5;n=parents.get(n)){const f=nodes.get(n)?.callFrame;if(f?.url)callers.push(key(n));}
    add(imageStacks,callers.join(' <- ')||'(no JS caller sampled)',weight);
   }
  }
  const rank=map=>[...map].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([functionLocation,us])=>({functionLocation,ms:Math.round(us/1000),percent:Math.round(1000*us/Math.max(1,sampled))/10}));
  console.log('PUBLIC CPU PROFILE '+JSON.stringify({mode:mobile?'mobile-emulation':'desktop',sampledMs:Math.round(sampled/1000),samples:profile.samples?.length||0,self:rank(self),inclusive:rank(inclusive)}));
  const imageTotal=[...imageStacks.values()].reduce((a,b)=>a+b,0);
  console.log('PUBLIC DRAWIMAGE CALLERS '+JSON.stringify({mode:mobile?'mobile-emulation':'desktop',sampledMs:Math.round(sampled/1000),drawImageMs:Math.round(imageTotal/1000),callers:[...imageStacks].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([stack,us])=>({stack,ms:Math.round(us/1000),percentOfDrawImage:Math.round(1000*us/Math.max(1,imageTotal))/10,percentOfProfile:Math.round(1000*us/Math.max(1,sampled))/10}))}));
  await profiler.send('Profiler.disable');await profiler.detach();
 }
 const copyRows=copyMode?await canvas.evaluate(()=>window.__copyQA.stop()):null;
 const after=await pose();
 const stats=await canvas.evaluate(c=>{
  const q=window.__publicQA;q.stop();
  const intervals=q.frames.slice(1).map((x,i)=>x-q.frames[i]).sort((a,b)=>a-b);
  const n=intervals.length,percentile=p=>n?intervals[Math.min(n-1,Math.floor(n*p))]:null;
  const detail=q.frames.slice(1).map((x,i)=>[Math.round(x-q.start),Math.round(x-q.frames[i])]);
  const windows=[];for(let from=0;from<q.end-q.start-2000;from+=5000){
   const bin=detail.filter(x=>x[0]>from&&x[0]<=from+5000).map(x=>x[1]).sort((a,b)=>a-b);
   if(bin.length)windows.push([from/1000,Math.round(1000*bin.length/bin.reduce((s,t)=>s+t,0)),bin[Math.floor(bin.length*.95)],bin.at(-1)]);
  }
  window.driveReport={windows,drops:detail.filter(a=>a[1]>=100).slice(0,25),longest:q.observed.sort((a,b)=>b.duration-a.duration).slice(0,5)};
  return {seconds:(q.end-q.start)/1000,completedFrames:q.frames.length,completedFPS:q.frames.length*1000/(q.end-q.start),rafFPS:q.raf.length*1000/(q.end-q.start),medianMs:percentile(.5),p95Ms:percentile(.95),maxMs:n?intervals[n-1]:null,stalls250ms:intervals.filter(x=>x>=250).length,peakKmh:Math.max(0,...q.speed),renderRetries:q.errors,pressure:c.dataset.motion,render:c.dataset.render,roads:c.dataset.roadBackend,hudFPS:document.getElementById('fps')?.textContent,mirrors:['mirror-left','mirror-right'].map(id=>{const el=document.getElementById(id);return [el.width,el.height];})};
 });
 const saves=await page.evaluate(()=>window.autosaves);
 const details=await canvas.evaluate(()=>window.driveReport);
 console.log('JOURNEY DETAIL '+JSON.stringify({preset,saves,...details}));
 if(!preset&&!west)assert.ok(saves.some(r=>r[1]>10),'a drive longer than 20 seconds must save automatically');
 const displacement=Math.hypot(after.x-before.x,after.y-before.y);
 const report={queued,rate:queued?rate:1,mode:mobile?'mobile-emulation':'desktop',profileMode,viewport,manifest,displacementMetres:displacement,...stats,pageErrors:errors};
 console.log('PUBLIC DRIVE '+JSON.stringify({...report,copyMode,preset,stress}));
 if(copyMode){
  assert.ok(copyRows.length>0&&copyRows.some(r=>r.calls>0&&r.sourcePixels>0),'no Canvas transfer samples');
  const totals=copyRows.reduce((out,r)=>({calls:out.calls+r.calls,sourcePixels:out.sourcePixels+r.sourcePixels,targetPixels:out.targetPixels+r.targetPixels,syncMs:out.syncMs+r.syncMs}),{calls:0,sourcePixels:0,targetPixels:0,syncMs:0});
  console.log('PUBLIC CANVAS TRANSFERS '+JSON.stringify({mode:report.mode,seconds:stats.seconds,frames:stats.completedFrames,totals,paths:copyRows.sort((a,b)=>b.syncMs-a.syncMs)}));
 }
 await page.screenshot({path:'/tmp/drive-public-'+(mobile?'mobile':'desktop')+(queued?'-oncoming-'+rate:west?'-west':'')+(preset?'-motion':'')+(copyMode?'-copies':profileMode?'-profile':'')+'.png'});
 assert.ok(displacement>2,'player must actually change position');assert.ok(stats.peakKmh>=6,'acceleration');assert.equal(stats.render,'ok');assert.equal(stats.renderRetries,0);assert.ok(stats.completedFrames>0,'no completed frames');assert.deepEqual(errors,[]);assert.ok(stats.mirrors.every(([w,h])=>w>1&&h>1));
 assert.ok(['0','1','2'].includes(stats.pressure));if(preset)assert.equal(stats.pressure,'2');
 if(!profileMode&&!copyMode&&!preset){
  const checkpoint=async()=>{
   await page.evaluate(()=>{window.lastDrivingSave=null;document.querySelector('iframe').contentWindow.postMessage({type:'trenerki-driving-save-now',mode:'journey'},location.origin);});
   await page.waitForFunction(()=>window.lastDrivingSave?.game?.v===0);
   const size=await page.evaluate(()=>JSON.stringify(window.lastDrivingSave).length);
   assert.ok(size<=60000,'game host would reject a checkpoint of '+size+' characters');
   console.log('CHECKPOINT SIZE',size);
   return page.evaluate(()=>{const {game:{x,y,a,dist,fuel},bank,vehicle,world,geometryRevision}=lastDrivingSave;return {x,y,a,dist,fuel,bank,vehicle,world,geometryRevision};});
  };
  const saved=await checkpoint();
  if(west){
    const groups=await page.evaluate(()=>window.lastDrivingSave.game.npcRecovery.length);
    console.log('WEST CONVOYS',groups);
    if(await f.locator('#settings-toggle').isEnabled()){
     await f.locator('#settings-toggle').click({timeout:5000});
     await f.locator('#drive-stats').filter({hasText:/Ostatnia jazda/}).waitFor({timeout:5000});
     console.log('SESSION STATS',await f.locator('#drive-stats').textContent());
     await f.locator('#settings-close').click();
    }
    assert.equal(saved.vehicle,7);
    assert.ok(groups>=3);
    if(!queued)assert.equal(stats.stalls250ms,0);
    if(queued){
     const count=await page.evaluate(()=>lastDrivingSave.game.events.filter(e=>e.roadPenalty===25).length);
     assert.equal(count,1);console.log('PENALTY PASS',count);
     const vehicles=await page.evaluate(()=>lastDrivingSave.game.nearTraffic.filter(a=>a[0]==='qa-car'||a[0]==='qa-van').map(a=>[a[0],a[4],a[5],a[12]]));
     console.log('QUEUE AT STOP',vehicles);
     assert.equal(vehicles.length,2);
     assert.ok(vehicles.every(v=>v[3]===0),'neither car should be wrecked');
     assert.ok(!await page.evaluate(()=>lastDrivingSave.game.accident),'unintended head-on crash');
    }
  }
  const crash=await page.evaluate(()=>window.lastDrivingSave.game.accident?.phase==='quiz');
  const aid=crash?await f.locator('#aid-question').textContent():null;
  console.log('EXPECTED RESUME MODE',crash?'accident':'journey');
  if(crash)assert.ok(aid?.length);
  assert.ok(saved.dist>2);
  await page.evaluate(()=>{
   window.resumeDrivingSave=structuredClone(window.lastDrivingSave);
   const el=document.querySelector('iframe');
   el.src=el.src+'&resumeCheck=1';
  });
  await page.waitForFunction(()=>window.resumeAccepted===true,null,{timeout:60000});
  if(crash){
   await f.locator('#aid-question').waitFor({state:'visible',timeout:60000});
   assert.equal(await f.locator('#aid-question').textContent(),aid);
   assert.ok(await f.locator('#aid-0').isEnabled());
  }else await f.locator('#road-quiz-0').waitFor({state:'visible',timeout:60000});
  const restored=await checkpoint();
  assert.equal(await page.evaluate(()=>window.lastDrivingSave.game.accident?.phase==='quiz'),crash);
  for(const key of ['x','y','a','dist','fuel','bank','vehicle','world','geometryRevision'])assert.equal(restored[key],saved[key],key+' survives a fresh game iframe');
  assert.deepEqual(errors,[]);
  console.log('PUBLIC RESUME PASS',mobile?'mobile':'desktop',JSON.stringify(restored));
 }
 if(queued&&rate===1){
   // The previous journey is already verified. Test restart only in this throwaway account.
   await f.locator('#road-quiz-0').click();
   await f.locator('#road-quiz').waitFor({state:'hidden'});
   await f.locator('#restart').click();
   await f.locator('#road-quiz-0').click({timeout:12000});
   await f.locator('#road-quiz').waitFor({state:'hidden'});
   const first=await pose();
   assert.ok(Math.hypot(first.x-before.x,first.y-before.y)>100);
   if(mobile){
    const b=await gas.boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:1}]});
   }else await page.keyboard.down('ArrowUp');
   try{await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>=6,null,{timeout:12000});}
   finally{if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('ArrowUp');}
   assert.deepEqual(errors,[]);
   console.log('RESTART PASS',JSON.stringify(first));
 }
 if(west&&!queued){
  for(const dir of ['left','right']){
   const left=dir==='left',signal=left?'#sl':'#sr',key=left?'ArrowLeft':'ArrowRight';
   await page.evaluate(dir=>{
    const {version,world,geometryRevision,zoom,vehicle}=initialSample;
    window.resumeDrivingSave={version,world,geometryRevision,zoom,vehicle,bank:0,game:{x:13997.3,y:21586.99998,a:Math.PI/2,t:25,dist:0}};
    window.resumeAccepted=false;
    const el=document.querySelector('iframe');
    el.src=el.src+'&approach='+dir;
   },dir);
   await page.waitForFunction(()=>window.resumeAccepted===true,null,{timeout:60000});
   await f.locator('#road-quiz-0').click({timeout:90000});
   await f.locator('#road-quiz').waitFor({state:'hidden',timeout:60000});
   const heading=()=>f.locator('#driving-minimap').evaluate(el=>Number(el.dataset.heading));
   const start=await pose();
   assert.ok(Math.hypot(start.x-13997.3,start.y-21586.99998)<.1);
   if(mobile)await f.locator(signal).tap();else await f.locator(signal).click();
   const session=mobile?await context.newCDPSession(page):null;
   const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
   const slot=async(k,id)=>{const {x,y,width,height}=await f.locator('[data-key="'+k+'"]').boundingBox();return {id,x:x+width/2,y:y+height/2};};
   const foot=await slot('gas',1),steer=await slot(dir,2);
   if(mobile)await touch('touchStart',[foot]);else await page.keyboard.down('ArrowUp');
   try{
    await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>=5,null,{timeout:15000});
    if(mobile)await touch('touchStart',[foot,steer]);else await page.keyboard.down(key);
    await page.waitForTimeout(140);
    if(mobile){await touch('touchEnd',[]);await touch('touchStart',[foot]);}else await page.keyboard.up(key);
    await page.waitForFunction(left=>{
     const at=document.querySelector('iframe').contentDocument.querySelector('#driving-minimap').dataset;
     return (left?Number(at.x)-14000:14000-Number(at.x))>14&&Math.cos(Number(at.heading))*(left?1:-1)>.95;
    },left,{timeout:16500});
   }finally{
    if(mobile)await touch('touchEnd',[]);else{await page.keyboard.up('ArrowUp');await page.keyboard.up(key);}
   }
   const end=await pose(),a=await heading();
   await page.screenshot({path:'/tmp/drive-public-turn-'+dir+'-'+(mobile?'mobile':'desktop')+'.png'});
   console.log('PUBLIC TURN',dir,JSON.stringify({end,a,errors}));
   assert.ok(Math.abs(end.y-21600)<6&&Math.sign(end.y-21600)===(left?1:-1));
   assert.deepEqual(errors,[]);
  }
 }
 await context.close();
}finally{await browser.close();}

// Reuse the same acceptance scenario in a clean browser, separate from the
// baseline and profiler. The existing CI command exercises this automatically.
if(profileMode&&!copyMode){
 const child=spawnSync(process.execPath,[process.argv[1],process.argv[2],'--copies'],{stdio:'inherit',env:process.env});
 if(child.error)throw child.error;
 assert.equal(child.status,0,'Canvas transfer diagnostic failed');
}
