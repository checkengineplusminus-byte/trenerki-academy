import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const camera=html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='));
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1280,height:760}});
 await page.setContent('<canvas id="gpu" width="1280" height="760"></canvas>');
 await page.addScriptTag({content:camera});
 await page.addScriptTag({path:new URL('../public/academy/driving-world-gpu.js',import.meta.url).pathname});
 const result=await page.evaluate(()=>{
  const canvas=document.getElementById('gpu'),R=DrivingWorldGPU.create(canvas);
  if(!R)throw Error('WebGL2 unavailable');
  const c=chaseCamera(50000,50000,0,1280,760,4,{length:4,width:1.8,height:1.5},1,false);
  const m=R.mesh(DrivingWorldGPU.prism(8,6,5,2));
  if(!R.begin(c,0,1))throw Error('renderer unavailable');
  const positions=[{x:50018,y:50000,z:0},{x:50025,y:50008,z:0}];
  const count=R.draw(m,positions,c.eye,[.72,.69,.62],[.5,.23,.15]);
  const gl=canvas.getContext('webgl2'),p=new Uint8Array(canvas.width*canvas.height*4);
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);
  let opaque=0,roof=0,wall=0;for(let i=0;i<p.length;i+=4){if(p[i+3]>200){opaque++;if(p[i]>p[i+1]*1.5)roof++;else wall++;}}
  const error=gl.getError();R.dispose();return {count,opaque,roof,wall,error};
 });
 assert.equal(result.count,2);assert.equal(result.error,0);assert.ok(result.opaque>1000,JSON.stringify(result));assert.ok(result.roof>50&&result.wall>50,JSON.stringify(result));
 console.log('PASS WebGL2 rendered geometry '+JSON.stringify(result));

 // Exercise the actual transitional adapter used by gameplay (not just
 // standalone drawArraysInstanced). The legacy caller must receive false
 // whenever a solid cannot be rendered, including before contextlost delivery.
 const painters=await page.evaluate(async()=>{
  const results=[];
  for(const [width,height] of [[390,760],[1280,760]]){
   const dest=document.createElement('canvas');dest.width=width;dest.height=height;
   const ctx=dest.getContext('2d',{willReadFrequently:true});
   const camera=chaseCamera(50000,50000,0,width,height,4,{length:4,width:1.8,height:1.5},1,width<500);
   let captured,gl;const original=HTMLCanvasElement.prototype.getContext;
   let painter;
   try{
    HTMLCanvasElement.prototype.getContext=function(type,...args){
     const r=original.call(this,type,...args);if(type==='webgl2'){captured=this;gl=r;}return r;
    };
    painter=DrivingWorldGPU.createSolidPainter();
   }finally{HTMLCanvasElement.prototype.getContext=original;}
   if(!painter||!gl)throw Error('Solid painter unavailable '+width);
   const color='#dd3322';
   // Select a deterministic fully-visible test box using only independent
   // projection bounds; do not select based on the painter's success.
   let fixture;
   for(const d of [14,22,32,45,60,80])for(const size of [2,4,6]){
    const x=camera.eye.x+d,y=camera.eye.y-size/2,top=size;
    const p=[];let near=false;
    for(const a of [x,x+size])for(const b of [y,y+size])for(const z of [0,top]){
     near||=camera.viewDepth(a,b,z)<=camera.near+.05;p.push(camera.project(a,b,z));
    }
    const left=Math.floor(Math.min(...p.map(v=>v[0])))-2,right=Math.ceil(Math.max(...p.map(v=>v[0])))+2,upper=Math.floor(Math.min(...p.map(v=>v[1])))-2,lower=Math.ceil(Math.max(...p.map(v=>v[1])))+2;
    if(!fixture&&!near&&left>=0&&upper>=0&&right<=width&&lower<=height&&right-left>=24&&lower-upper>=24&&right-left<=384&&lower-upper<=384)fixture={x,y,size,top,left,right,upper,lower};
   }
   if(!fixture)throw Error('No bounded fixture '+width);
   const {x,y,size,top,left,right,upper,lower}=fixture;
   const paint=()=>painter.draw(ctx,camera,0,x,y,size,size,top,0,color,1);
   const success=paint(),data=ctx.getImageData(0,0,width,height).data;
   let opaque=0,outside=0,red=0;
   for(let i=0;i<data.length;i+=4)if(data[i+3]>0){
    const px=(i/4)%width,py=Math.floor(i/4/width);
    if(px<left||px>=right||py<upper||py>=lower)outside++;
    if(data[i+3]>200)opaque++;if(data[i]>data[i+1]*2)red++;
   }
   ctx.clearRect(0,0,width,height);
   const rejectsNear=painter.draw(ctx,camera,0,camera.eye.x-1,camera.eye.y-1,2,2,2,0,color,1)===false;
   const ext=gl.getExtension('WEBGL_lose_context');if(!ext)throw Error('Context loss extension unavailable');
   const lostEvent=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('contextlost event timeout')),3000);
    captured.addEventListener('webglcontextlost',()=>{clearTimeout(timer);resolve();},{once:true});
   });
   ext.loseContext();
   const immediate=paint()===false;
   await lostEvent;
   const afterEvent=paint()===false,blank=ctx.getImageData(0,0,width,height).data.every(v=>v===0);
   results.push({width,success,opaque,red,outside,rejectsNear,immediate,afterEvent,blank});
  }
  return results;
 });
 for(const p of painters){
  assert.ok(p.success&&p.opaque>100&&p.red>100&&p.outside===0,'bounded adapter pixels '+JSON.stringify(p));
  assert.ok(p.rejectsNear&&p.immediate&&p.afterEvent&&p.blank,'fallback contract after context loss '+JSON.stringify(p));
 }
 console.log('PASS bounded world painter and immediate context-loss fallback '+JSON.stringify(painters));

 // End-to-end A/B on the actual frame loop, with matched quality and
 // initial clock. No physics, traffic, mirrors or native input bypassed.
 // Headless software WebGL timings are diagnostic, not production FPS.
 const base=process.argv[2]||'http://127.0.0.1:8787';
 function patch(source,old,next){
  assert.equal(source.split(old).length,2,'unique instrumentation anchor '+old.slice(0,80));
  return source.replace(old,next);
 }
 assert.equal(html.split(' const worldGpuEnabled=false;').length,2,'production world GPU must be locked off');
 let profiled=patch(html,' function solid(x,y,ww,hh,height,color,bottom=0){',' function solid(x,y,ww,hh,height,color,bottom=0){if(window.__qaGpuPerf?.active)window.__qaGpuPerf.solids++;');
 profiled=patch(profiled,'canvas.dataset.worldGpu="solid";return;','canvas.dataset.worldGpu="solid";if(window.__qaGpuPerf?.active)window.__qaGpuPerf.gpu++;return;');
 profiled=patch(profiled,'if(!overviewOpen&&elapsed>0){','if(!overviewOpen&&elapsed>0&&(!window.__qaGpuPerf?.active||window.__qaAdaptive)){');
 // The fixed-quality diagnostic must also isolate the long-frame adaptation
 // path; adaptive samples still exercise it. Assertions remain unchanged.
 profiled=patch(profiled,'if(!document.hidden&&heavyFrames>0&&!constrained){heavyFrames=5;adaptWork(250,250);}','if(!document.hidden&&heavyFrames>0&&!constrained&&(!window.__qaGpuPerf?.active||window.__qaAdaptive)){heavyFrames=5;adaptWork(250,250);}');
 profiled=patch(profiled,'if(quality>0){quality=0;slowFrames=fastFrames=0;resize();}','if(quality>0&&(!window.__qaGpuPerf?.active||window.__qaAdaptive)){quality=0;slowFrames=fastFrames=0;resize();}');
 profiled=patch(profiled,'  const spent=Math.max(0,nowMs()-frameStart);','  if(window.__qaGpuPerf?.active){const p=window.__qaGpuPerf;p.frames.push({t,work:Math.max(0,nowMs()-frameStart),dist:g.dist,sim:g.t,quality,render:canvas.dataset.render,accident:!!g.accident,done:g.done});}\n  const spent=Math.max(0,nowMs()-frameStart);');
 profiled=patch(profiled,' function save(){',' window.__qaGpuStart=()=>{if(!window.__qaAdaptive){quality=1;resize();}window.__qaGpuPerf={active:true,frames:[],solids:0,gpu:0,startDist:g.dist,startSim:g.t};};\n function save(){');
 // Record work separately from the rAF gap: the headless compositor may
 // introduce wait time. Instrument only the intercepted QA fixture.
 profiled=patch(profiled,'  drawMirrors(vehiclePose,visualTraffic,visualT,citizenBodies);','  const qaMirrorStart=nowMs();drawMirrors(vehiclePose,visualTraffic,visualT,citizenBodies);if(window.__qaGpuPerf?.active)window.__qaGpuPerf.mirrorWork+=nowMs()-qaMirrorStart;');
 profiled=patch(profiled,' function citizenProfile(p,fallback){',' function citizenProfile(p,fallback){if(window.__qaGpuPerf?.active){window.__qaGpuPerf.citizenCalls++;if(window.__qaGpuPerf.uncached)return buildCitizenProfile(p,fallback);}');
 profiled=patch(profiled,' function buildCitizenProfile(p,fallback){',' function buildCitizenProfile(p,fallback){if(window.__qaGpuPerf?.active)window.__qaGpuPerf.citizenBuilds++;');
 profiled=patch(profiled,'window.__qaGpuPerf={active:true,frames:[],solids:0,gpu:0,startDist:g.dist,startSim:g.t};','window.__qaGpuPerf={active:true,frames:[],solids:0,gpu:0,mirrorWork:0,citizenCalls:0,citizenBuilds:0,uncached:window.__qaUncached===true,startDist:g.dist,startSim:g.t};');
 // Separate coarse stages in the intercepted QA fixture only; this does not change production code or force timing thresholds.
 profiled=patch(profiled," function draw(elapsed=1/60){"," function draw(elapsed=1/60){const qa=window.__qaGpuPerf?.active?window.__qaGpuPerf:null,qaDrawStart=nowMs();let qaStageStart=qaDrawStart;if(qa)qa.preDrawWork+=qaDrawStart-qa.frameStart;");
 profiled=patch(profiled,"  // Deterministic landscape: real-size water, woodland, fields, and settlements.","  if(qa){const n=nowMs();qa.setupWork+=n-qaStageStart;qaStageStart=n;}\n  // Deterministic landscape: real-size water, woodland, fields, and settlements.");
 profiled=patch(profiled,"  for(const path of E.footpathsNear(camera.x,camera.y,sight+20)){","  if(qa){const n=nowMs();qa.terrainWork+=n-qaStageStart;qaStageStart=n;}\n  for(const path of E.footpathsNear(camera.x,camera.y,sight+20)){");
 profiled=patch(profiled,"  if(oblique){add(vehiclePose.x,vehiclePose.y,()=>{const body=g.suspension","  if(qa){const n=nowMs();qa.worldWork+=n-qaStageStart;qaStageStart=n;qa.objects+=objects.length;}\n  if(oblique){add(vehiclePose.x,vehiclePose.y,()=>{const body=g.suspension");
 profiled=patch(profiled,"  if(Number.isFinite(camera.horizon)&&typeof ctx.createLinearGradient===","  if(qa){const n=nowMs();qa.objectWork+=n-qaStageStart;qaStageStart=n;}\n  if(Number.isFinite(camera.horizon)&&typeof ctx.createLinearGradient===");
 profiled=patch(profiled,"  // Subtle overcast/mist overlay and one batched rain path.","  if(qa){const n=nowMs();qa.hazeMirrorWork+=n-qaStageStart;qaStageStart=n;}\n  // Subtle overcast/mist overlay and one batched rain path.");
 profiled=patch(profiled," }\n const keymap={ArrowUp:","  if(qa){const n=nowMs();qa.weatherWork+=n-qaStageStart;qa.drawWork+=n-qaDrawStart;}\n }\n const keymap={ArrowUp:");
 profiled=patch(profiled,"  const frameStart=nowMs();","  const frameStart=nowMs();if(window.__qaGpuPerf?.active)window.__qaGpuPerf.frameStart=frameStart;");
 profiled=patch(profiled,"displayCtx.setTransform(1,0,0,1,0,0);displayCtx.drawImage(frameCanvas,0,0,canvas.width,canvas.height);","const qaPresentStart=nowMs();displayCtx.setTransform(1,0,0,1,0,0);displayCtx.drawImage(frameCanvas,0,0,canvas.width,canvas.height);if(window.__qaGpuPerf?.active)window.__qaGpuPerf.presentWork+=nowMs()-qaPresentStart;");
 profiled=patch(profiled,"  try{drawMiniMap(t);}catch(error){","  const qaMiniStart=nowMs();try{drawMiniMap(t);}catch(error){");
 profiled=patch(profiled,"  const spent=Math.max(0,nowMs()-frameStart);","  if(window.__qaGpuPerf?.active)window.__qaGpuPerf.miniWork+=nowMs()-qaMiniStart;\n  const spent=Math.max(0,nowMs()-frameStart);");
 profiled=patch(profiled,'mirrorWork:0,citizenCalls:0',"mirrorWork:0,preDrawWork:0,setupWork:0,terrainWork:0,worldWork:0,objectWork:0,hazeMirrorWork:0,weatherWork:0,drawWork:0,presentWork:0,miniWork:0,objects:0,citizenCalls:0");
 // Separate authored vehicle draw cost (including GPU/compositor submission)
 // from generic vehicle and pedestrian work. Timings are inclusive and must
 // not be added together; no hooks are installed in production.
 profiled=patch(profiled,' window.__qaGpuStart=()=>{',' '+`const qaRecord=(name,begin)=>{const p=window.__qaGpuPerf;if(!p?.active)return;const v=p.detail[name]||(p.detail[name]={calls:0,work:0});v.calls++;v.work+=nowMs()-begin;};
 const qaVehicleOriginal=renderVehicleMesh;
 renderVehicleMesh=function(...args){const begin=nowMs();try{return qaVehicleOriginal.apply(this,args);}finally{qaRecord(args[0]?.mirror?"vehicleMirror":"vehicleMain",begin);}};
 const qaPersonOriginal=paintCitizen3D;
 paintCitizen3D=function(...args){const begin=nowMs();try{return qaPersonOriginal.apply(this,args);}finally{qaRecord("pedestrianMain",begin);}};
 let qaAuthoredInstalled=false;
 window.__qaGpuStart=()=>{const R=globalThis.DrivingAuthoredRenderer;
 if(R&&!qaAuthoredInstalled){qaAuthoredInstalled=true;const original=R.draw;R.draw=function(...args){
  const env=args[0],site=env.preview?"garage":env.mirror?"mirror":"main",before=R.status.draws[site],software=R.status.softwareDraws[site],begin=nowMs();let result;
  try{result=original.apply(this,args);return result;}
  finally{qaRecord("authored:"+site+":"+(R.status.softwareDraws[site]>software?"software":R.status.draws[site]>before?"gpu":result?"culled":"fallback"),begin);}
 };}`);
 profiled=patch(profiled,'frames:[],solids:0,gpu:0,mirrorWork:0','frames:[],detail:{},solids:0,gpu:0,mirrorWork:0');
 const stats=frames=>{
  const gaps=frames.slice(1).map((f,i)=>f.t-frames[i].t),quant=(a,p)=>[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.ceil(a.length*p)-1)];
  return {fps:+(1000*gaps.length/gaps.reduce((a,b)=>a+b,0)).toFixed(2),p95FrameMs:+quant(gaps,.95).toFixed(2),p95WorkMs:+quant(frames.map(f=>f.work),.95).toFixed(2)};
 };
 for(const [width,height] of [[390,700],[1280,720]]){
  const pair=[];
  for(const variant of ['cpu','uncached','gpu','adaptive']){
   const enabled=variant==='gpu';
   const context=await browser.newContext({viewport:{width,height},hasTouch:width<500,isMobile:width<500}),p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(variant=>{const fixed=Date.parse('2026-12-08T11:00:00Z');Date.now=()=>fixed;window.__qaUncached=variant==='uncached';window.__qaAdaptive=variant==='adaptive';},variant);
   // Only the intercepted local QA fixture can enable the prototype. The
   // CPU fixture deliberately receives the same query string to catch any
   // accidental restoration of a public URL opt-in.
   const fixture=enabled?patch(profiled,' const worldGpuEnabled=false;',' const worldGpuEnabled=true;'):profiled;
   await p.route('**/academy/gpu-gameplay-qa?*',route=>route.fulfill({contentType:'text/html',body:fixture}));
   try{
    await p.goto(base+'/academy/gpu-gameplay-qa?worldGpu=1',{waitUntil:'domcontentloaded'});
    await p.locator('#road-quiz-0').click({timeout:20000});
    await p.locator('#map').click();
    await p.evaluate(()=>window.__qaGpuStart());
    const gas=await p.locator('[data-key="gas"]').boundingBox();
    const cdp=width<500?await context.newCDPSession(p):null;
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]});
    else await p.keyboard.down('ArrowUp');
    let sample;
    try{
     await p.waitForFunction(()=>{const q=window.__qaGpuPerf,adaptive=window.__qaAdaptive;return q.frames.length>=(adaptive?60:25)&&q.frames.at(-1).sim-q.startSim>=(adaptive?2:1);},null,{timeout:variant==='adaptive'?60000:25000,polling:100});
     sample=await p.evaluate(()=>{const q=window.__qaGpuPerf;q.active=false;return q;});
    }finally{
     if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.keyboard.up('ArrowUp');
    }
    const end=sample.frames.at(-1),report={width,height,enabled,variant,citizenCalls:sample.citizenCalls,citizenBuilds:sample.citizenBuilds,mirrorWorkPerFrame:+(sample.mirrorWork/sample.frames.length).toFixed(2),stageMsPerFrame:Object.fromEntries(["preDrawWork","setupWork","terrainWork","worldWork","objectWork","hazeMirrorWork","weatherWork","drawWork","presentWork","miniWork"].map(k=>[k,+(sample[k]/sample.frames.length).toFixed(2)])),objectsPerFrame:+(sample.objects/sample.frames.length).toFixed(1),renderDetail:Object.fromEntries(Object.entries(sample.detail).map(([k,v])=>[k,{calls:v.calls,msPerFrame:+(v.work/sample.frames.length).toFixed(2),msPerCall:+(v.work/v.calls).toFixed(3)}])),frames:sample.frames.length,qualityCounts:sample.frames.reduce((a,f)=>(a[f.quality]=(a[f.quality]||0)+1,a),{}),simToWallRatio:+((end.sim-sample.frames[0].sim)/Math.max(.001,(end.t-sample.frames[0].t)/1000)).toFixed(3),simSeconds:+(end.sim-sample.startSim).toFixed(3),distanceM:+(end.dist-sample.startDist).toFixed(3),solidCalls:sample.solids,gpuDraws:sample.gpu,...stats(sample.frames)};
    console.log('GPU GAMEPLAY PROFILE '+JSON.stringify(report));
    assert.ok(sample.frames.every(f=>(variant==='adaptive'?Number.isInteger(f.quality)&&f.quality>=0&&f.quality<=(width<500?1:2):f.quality===1)&&f.render==='ok'&&!f.accident&&!f.done),'native gameplay maintained without render errors '+JSON.stringify(report));
    assert.ok(report.distanceM>0&&Number.isFinite(report.fps)&&report.fps>0,'actual driving and frame timings '+JSON.stringify(report));
    assert.equal(errors.length,0,errors.join('; '));
    assert.ok(Object.values(report.stageMsPerFrame).every(v=>Number.isFinite(v)&&v>=0)&&report.stageMsPerFrame.drawWork>0&&report.objectsPerFrame>0,'measured rendering stages '+JSON.stringify(report));
    assert.ok(Object.values(report.renderDetail).every(v=>v.calls>0&&Number.isFinite(v.msPerCall)&&v.msPerCall>=0),'actual renderer breakdown');
    assert.ok(report.renderDetail.vehicleMain?.calls>0&&Object.keys(report.renderDetail).some(k=>k.startsWith('authored:')),'real vehicle and authored-renderer paths measured');
    if(!enabled)assert.equal(report.gpuDraws,0,'production gate stays off even with worldGpu=1');
    if(variant==='uncached')assert.equal(report.citizenCalls,report.citizenBuilds,'baseline bypasses appearance reuse');
    else assert.ok(report.citizenBuilds<=report.citizenCalls,'cached profile build count');
    // Zero eligible GPU solids is not a valid GPU performance comparison.
    pair.push(report);
    await p.screenshot({path:'/tmp/trenerki-driving-gpu-profile-'+width+'-' +variant+'.png'});
   }finally{await context.close();}
  }
  console.log('GPU GAMEPLAY A/B '+JSON.stringify({width,cpu:pair[0],gpu:pair[2],comparedGpu:pair[2].gpuDraws>0,softwareWebGL:true}));
  console.log('ADAPTIVE GAMEPLAY PROFILE '+JSON.stringify(pair[3]));
  console.log('CITIZEN GAMEPLAY A/B '+JSON.stringify({width,cached:pair[0],uncached:pair[1],comparedCitizenCache:pair[0].citizenCalls>0&&pair[1].citizenCalls>0,softwareWebGL:true}));
 }

}finally{await browser.close();}
