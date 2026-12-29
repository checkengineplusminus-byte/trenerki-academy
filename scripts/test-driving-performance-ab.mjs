// Same-runner historical/current comparison. Test-only route interception;
// no production changes, no Expo jobs, no external traffic or accounts.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const historical='fd3696a7f25d5f47b7c8279580b05448a21eb20f'; // PR #124, 2026-12-08
const previousRelease='7cbc3e5233b42415bf700af4ad695dca152e1916'; // PR #162, verified live 2026-12-15
const liveAuto='a8ea6ef2c6ab8466275d523f77fcfd188dbf9bcd'; // #166 production automatic mode
const baseline=process.env.DRIVE_AB_LIVE==='1'?liveAuto:process.env.DRIVE_AB_PREVIOUS==='1'?previousRelease:historical;
const candidate=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const git=(args)=>execFileSync('git',args,{maxBuffer:32*1024*1024});
try{git(['cat-file','-e',baseline+'^{commit}']);}catch{git(['fetch','--no-tags','--depth=1','origin',baseline]);}
const root=resolve('public'),origin='http://127.0.0.1:8787';
const htmlPath='academy/driving-world.html',anchor='  const spent=Math.max(0,nowMs()-frameStart);';
const hook=anchor+`
  if(window.__driveAB?.active){
   const q=window.__driveAB;
   if(g.accident||g.done||canvas.dataset.render==='retry'){q.problem={accident:!!g.accident,done:!!g.done,render:canvas.dataset.render};q.active=false;}
   else if(!overviewOpen&&canvas.dataset.render==='ok'&&g.t>q.start.sim){
    q.frames.push({t,work:spent,sim:g.t,dist:g.dist,quality,pixels:canvas.width*canvas.height});
    if(g.t-q.start.sim>=6)q.active=false;
   }
  }`;
const startHook=` window.__driveABStart=()=>{
  window.__driveAB={active:true,frames:[],problem:null,start:{x:g.x,y:g.y,a:g.a,sim:g.t,dist:g.dist,clock:g.worldT,index:g.index,quality,traffic:g.traffic?.length??0}};
 };
 function save(){`;
function instrument(html){
 assert.equal(html.split(anchor).length,2,'unique frame anchor');
 assert.equal(html.split(' function save(){').length,2,'unique start anchor');
 return html.replace(anchor,hook).replace(' function save(){',startHook);
}
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css',json:'application/json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',woff2:'font/woff2',wasm:'application/wasm'};
const variants={baseline,candidate};
const cache=new Map();
function read(variant,path){
 const key=variant+':'+path;if(cache.has(key))return cache.get(key);
 const buf=variant==='baseline'?git(['show',baseline+':public/'+path]):readFileSync(resolve(root,path));
 const body=path===htmlPath?Buffer.from(instrument(buf.toString('utf8'))):buf;
 cache.set(key,body);return body;
}
for(const v of Object.keys(variants))read(v,htmlPath); // verify both exact sources before launch
const percentile=(xs,p)=>{const s=[...xs].sort((a,b)=>a-b);return s[Math.max(0,Math.ceil(p*s.length)-1)];};
const median=xs=>{const s=[...xs].sort((a,b)=>a-b);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2;};
const round=n=>+n.toFixed(2);
const browser=await chromium.launch({headless:true});
let benchmarkFailure=null;
try{
 console.log('DRIVE AB ENV '+JSON.stringify({baseline,candidate,chromium:browser.version(),forcedSwiftShader:false,clock:'2026-12-08T11:00:00Z',sampleSimSeconds:6,quality:'native adaptive',repeats:2}));
 async function sample(variant,width,height,repeat){
  const mobile=width<500,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,locale:'pl-PL',timezoneId:'Europe/Warsaw',serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Driving 3D render failed'))errors.push(m.text());});
  await context.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-08T11:00:00Z');let seed=123456;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
  // Match the published supersampled mode when comparing with #162. The
  // historical comparison above and the additional automatic run use defaults.
  const compareSharp=process.env.DRIVE_AB_PREVIOUS==='1'&&process.env.DRIVE_AB_AUTO!=='1';
  if(compareSharp)await context.addInitScript(()=>localStorage.setItem('trenerki-driving-sharp-v1','on'));
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin){await route.abort();return;}
   const path=decodeURIComponent(u.pathname).replace(/^\/+/, '');
   if(!path||path.split('/').some(s=>s==='..'||s==='.')||path.includes('\\')){await route.fulfill({status:404,body:''});return;}
   try{await route.fulfill({status:200,contentType:types[path.split('.').at(-1)]||'application/octet-stream',body:read(variant,path)});}
   catch{await route.fulfill({status:404,body:'Not found in exact revision'});}
  });
  try{
   await page.goto(origin+'/'+htmlPath,{waitUntil:'domcontentloaded'});
   await page.locator('#road-quiz-0').click({timeout:30000});await page.locator('#map').click();
   await page.evaluate(()=>window.__driveABStart());
   const gas=await page.locator('[data-key="gas"]').boundingBox();if(mobile)assert.ok(gas,'native gas control');
   const cdp=mobile?await context.newCDPSession(page):null;
   if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]});
   else await page.keyboard.down('ArrowUp');
   let q;
   try{
    await page.waitForFunction(()=>window.__driveAB&&!window.__driveAB.active,null,{timeout:65000,polling:100});
    q=await page.evaluate(()=>window.__driveAB);
   }finally{if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('ArrowUp');}
   assert.equal(errors.length,0,errors.join('; '));assert.equal(q.problem,null,JSON.stringify(q.problem));assert.ok(q.frames.length>=5,'too few real rendered frames');
   const first=q.frames[0],last=q.frames.at(-1),gaps=q.frames.slice(1).map((f,i)=>f.t-q.frames[i].t);
   const fps=1000*gaps.length/gaps.reduce((a,b)=>a+b,0),sim=last.sim-q.start.sim,distance=last.dist-q.start.dist;
   assert.ok(Number.isFinite(fps)&&fps>0&&sim>=6&&distance>0,'measured moving 3D gameplay');
   const report={variant,sha:variants[variant],width,height,repeat,start:q.start,frames:q.frames.length,fps:round(fps),p50FrameMs:round(percentile(gaps,.5)),p95FrameMs:round(percentile(gaps,.95)),p95WorkMs:round(percentile(q.frames.map(f=>f.work),.95)),simSeconds:round(sim),distanceM:round(distance),simToWall:round((last.sim-first.sim)/((last.t-first.t)/1000)),quality:q.frames.reduce((a,f)=>(a[f.quality]=(a[f.quality]||0)+1,a),{}),pixels:median(q.frames.map(f=>f.pixels))};
   console.log('DRIVE AB SAMPLE '+JSON.stringify(report));
   await page.screenshot({path:'/tmp/trenerki-driving-ab-'+baseline.slice(0,12)+'-'+variant+'-'+width+'-'+repeat+'.png'});
   return report;
  }finally{await context.close();}
 }
 let regressions=0;
 for(const [width,height] of [[390,700],[1280,720]]){
  const reports=[];
  for(let repeat=0;repeat<2;repeat++)for(const v of repeat===0?['baseline','candidate']:['candidate','baseline'])reports.push(await sample(v,width,height,repeat));
  const old=reports.filter(r=>r.variant==='baseline'),next=reports.filter(r=>r.variant==='candidate');
  for(let i=0;i<old.length;i++){const a=old[i],b=next[i];assert.equal(a.start.index,b.start.index,'same category');assert.ok(Math.hypot(a.start.x-b.start.x,a.start.y-b.start.y)<1,'same starting scene');assert.ok(Math.abs(a.distanceM-b.distanceM)<=Math.max(3,a.distanceM*.15),'comparable driven distance');}
  const oldFps=median(old.map(r=>r.fps)),newFps=median(next.map(r=>r.fps));
  // Only call a regression when the paired result repeats in both orders.
  const regression=old.every((a,i)=>next[i].fps<a.fps*.85&&next[i].p95FrameMs>a.p95FrameMs*1.15);
  if(regression)regressions++;
  if(process.env.DRIVE_AB_AUTO==='1'){
   const floor=width<500?208000:410000;
   assert.ok(next.every(r=>r.pixels>=floor*.99),'automatic mode respects detail floor');
   if(baseline===liveAuto)assert.ok(median(next.map(r=>r.pixels))>=median(old.map(r=>r.pixels))*.99,'same automatic-mode detail as the live release');
   console.log('DRIVE AUTO PIXELS '+JSON.stringify({width,height,auto:median(next.map(r=>r.pixels)),previous:median(old.map(r=>r.pixels))}));
  }else if(process.env.DRIVE_AB_PREVIOUS==='1'){
   const oldPixels=median(old.map(r=>r.pixels)),newPixels=median(next.map(r=>r.pixels));
   console.log('DRIVE AB PIXELS '+JSON.stringify({width,height,oldPixels,newPixels,ratio:round(newPixels/oldPixels)}));
   assert.ok(newPixels>=oldPixels*.99,'do not trade published image detail for FPS');
  }
  console.log('DRIVE AB RESULT '+JSON.stringify({width,height,baselineFps:round(oldFps),candidateFps:round(newFps),fpsRatio:round(newFps/oldFps),baselineP95FrameMs:median(old.map(r=>r.p95FrameMs)),candidateP95FrameMs:median(next.map(r=>r.p95FrameMs)),regression,threshold:'both paired runs >15% FPS loss and >15% p95 frame slowdown',note:'headless runner, not physical-device certification'}));
 }
 assert.equal(regressions,0,'repeatable gameplay performance regression versus '+baseline);
}catch(error){benchmarkFailure=error;console.error('DRIVE AB FAILURE',error);}
finally{await browser.close();}

// Keep the historical gate and original motion suite. Also run a matched
// A/B against the actual immediately preceding public graphics release.
if(process.env.DRIVE_AB_PREVIOUS!=='1'){
 // Collect both baselines even when the historical comparison fails.
 // Every original assertion still blocks CI; never substitute one baseline for another.
 const failures=benchmarkFailure?[benchmarkFailure]:[];
 try{await import('./test-driving-motion.mjs');}catch(error){failures.push(error);}
 try{execFileSync(process.execPath,[new URL(import.meta.url).pathname],{stdio:'inherit',env:{...process.env,DRIVE_AB_PREVIOUS:'1'}});}catch(error){failures.push(error);}
 try{execFileSync(process.execPath,[new URL(import.meta.url).pathname],{stdio:'inherit',env:{...process.env,DRIVE_AB_PREVIOUS:'1',DRIVE_AB_AUTO:'1'}});}catch(error){failures.push(error);}
 try{execFileSync(process.execPath,[new URL(import.meta.url).pathname],{stdio:'inherit',env:{...process.env,DRIVE_AB_PREVIOUS:'1',DRIVE_AB_AUTO:'1',DRIVE_AB_LIVE:'1'}});}catch(error){failures.push(error);}
 if(failures.length)throw new AggregateError(failures,'Drive performance or motion gate failed');
}else if(benchmarkFailure){throw benchmarkFailure;}
