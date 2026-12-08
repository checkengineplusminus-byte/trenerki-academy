import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const origin='https://trenerki.com';
const sourceDir=process.env.DRIVE_SOURCE_DIR;
assert.ok(sourceDir,'DRIVE_SOURCE_DIR must identify the verified production source checkout');
const sourceFiles=['driving-world.html','driving-world-engine.js','driving-authored-mesh.js','driving-authored-renderer.js'];
const digest=createHash('sha256');
for(const [i,file] of sourceFiles.entries()){if(i)digest.update('\0');digest.update(readFileSync(join(sourceDir,file)));}
const expected=digest.digest('hex');
const res=await fetch(origin+'/academy/driving-release.json?qa='+Date.now(),{cache:'no-store'});
assert.equal(res.status,200);
const manifest=await res.json();
assert.equal(manifest.sourceHash,expected);
assert.match(manifest.path,/^\/academy\/driving-world\.[a-f0-9]{12}\.html$/);
const mobile=process.argv[2]==='mobile',profileMode=process.argv.includes('--profile');
const viewport=mobile?{width:390,height:760}:{width:1280,height:760};
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Only the synthetic account host is intercepted. All game resources and
 // the immutable HTML itself are fetched directly from public production.
 await page.route(origin+'/__drive_live_qa__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}</style><script>addEventListener("message",e=>{if(e.origin!==location.origin||e.source!==document.querySelector("iframe").contentWindow)return;if(e.data?.type==="trenerki-driving-ready")e.source.postMessage({type:"trenerki-driving-restore",mode:"journey",snapshot:null},location.origin);if(e.data?.type==="trenerki-driving-save")window.lastDrivingSave=e.data.snapshot})</script><iframe src="'+manifest.path+'?account=1"></iframe>'}));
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
 const before=await pose();assert.ok(Number.isFinite(before.x)&&Number.isFinite(before.y));
 await canvas.evaluate(c=>{
  const qa=window.__publicQA={frames:[],raf:[],speed:[],errors:0,start:performance.now(),stopped:false};
  const observer=new MutationObserver(records=>{for(const m of records)if(m.attributeName==='data-render'){if(c.dataset.render==='ok')qa.frames.push(performance.now());else qa.errors++;}});
  observer.observe(c,{attributes:true,attributeFilter:['data-render']});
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
  await page.waitForTimeout(5000);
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
 const after=await pose();
 const stats=await canvas.evaluate(c=>{
  const q=window.__publicQA;q.stop();
  const intervals=q.frames.slice(1).map((x,i)=>x-q.frames[i]).sort((a,b)=>a-b);
  const n=intervals.length,percentile=p=>n?intervals[Math.min(n-1,Math.floor(n*p))]:null;
  return {seconds:(q.end-q.start)/1000,completedFrames:q.frames.length,completedFPS:q.frames.length*1000/(q.end-q.start),rafFPS:q.raf.length*1000/(q.end-q.start),medianMs:percentile(.5),p95Ms:percentile(.95),maxMs:n?intervals[n-1]:null,stalls250ms:intervals.filter(x=>x>=250).length,peakKmh:Math.max(0,...q.speed),renderRetries:q.errors,render:c.dataset.render,hudFPS:document.getElementById('fps')?.textContent,mirrors:['mirror-left','mirror-right'].map(id=>{const el=document.getElementById(id);return [el.width,el.height];})};
 });
 const displacement=Math.hypot(after.x-before.x,after.y-before.y);
 const report={mode:mobile?'mobile-emulation':'desktop',profileMode,viewport,manifest,displacementMetres:displacement,...stats,pageErrors:errors};
 console.log('PUBLIC DRIVE '+JSON.stringify(report));
 await page.screenshot({path:'/tmp/drive-public-'+(mobile?'mobile':'desktop')+(profileMode?'-profile':'')+'.png'});
 assert.ok(displacement>2,'player must actually change position');assert.ok(stats.peakKmh>=6,'acceleration');assert.equal(stats.render,'ok');assert.equal(stats.renderRetries,0);assert.ok(stats.completedFrames>0,'no completed frames');assert.deepEqual(errors,[]);assert.ok(stats.mirrors.every(([w,h])=>w>1&&h>1));
 await context.close();
}finally{await browser.close();}
