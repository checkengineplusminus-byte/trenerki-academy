import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base='http://127.0.0.1:8787',mobile=process.argv[2]==='mobile',width=mobile?390:1363,height=mobile?844:936;
const html=readFileSync('public/academy/driving-world.html','utf8');
 function patch(source,old,next){
  assert.equal(source.split(old).length,2,'unique instrumentation anchor '+old.slice(0,80));
  return source.replace(old,next);
 }
 assert.equal(html.split(' const worldGpuEnabled=false;').length,2,'production world GPU must be locked off');
 let profiled=patch(html,' function solid(x,y,ww,hh,height,color,bottom=0){',' function solid(x,y,ww,hh,height,color,bottom=0){if(window.__qaGpuPerf?.active)window.__qaGpuPerf.solids++;');
 profiled=patch(profiled,'canvas.dataset.worldGpu="solid";return;','canvas.dataset.worldGpu="solid";if(window.__qaGpuPerf?.active)window.__qaGpuPerf.gpu++;return;');
 profiled=patch(profiled,'if(!overviewOpen&&elapsed>0){','if(!overviewOpen&&elapsed>0&&(!window.__qaGpuPerf?.active||window.__qaAdaptive)){');
 profiled=patch(profiled,'if(quality>0){quality=0;slowFrames=fastFrames=0;resize();}','if(quality>0&&(!window.__qaGpuPerf?.active||window.__qaAdaptive)){quality=0;slowFrames=fastFrames=0;resize();}');
 profiled=patch(profiled,'  const spent=Math.max(0,nowMs()-frameStart);','  if(window.__qaGpuPerf?.active){const p=window.__qaGpuPerf;p.frames.push({t,work:Math.max(0,nowMs()-frameStart),dist:g.dist,sim:g.t,quality,render:canvas.dataset.render,accident:!!g.accident,done:g.done});}\n  const spent=Math.max(0,nowMs()-frameStart);');
 profiled=patch(profiled,' function save(){',' window.__qaGpuStart=()=>{if(!window.__qaAdaptive){quality=1;resize();}window.__qaGpuPerf={active:true,frames:[],solids:0,gpu:0,startDist:g.dist,startSim:g.t};};\n function save(){');
 // Record work separately from the rAF gap: the headless compositor may
 // introduce wait time. Instrument only the intercepted QA fixture.
 profiled=patch(profiled,'  drawMirrors(pose,visualTraffic,visualT,citizenBodies);','  const qaMirrorStart=nowMs();drawMirrors(pose,visualTraffic,visualT,citizenBodies);if(window.__qaGpuPerf?.active)window.__qaGpuPerf.mirrorWork+=nowMs()-qaMirrorStart;');
 profiled=patch(profiled,' function citizenProfile(p,fallback){',' function citizenProfile(p,fallback){if(window.__qaGpuPerf?.active){window.__qaGpuPerf.citizenCalls++;if(window.__qaGpuPerf.uncached)return buildCitizenProfile(p,fallback);}');
 profiled=patch(profiled,' function buildCitizenProfile(p,fallback){',' function buildCitizenProfile(p,fallback){if(window.__qaGpuPerf?.active)window.__qaGpuPerf.citizenBuilds++;');
 profiled=patch(profiled,'window.__qaGpuPerf={active:true,frames:[],solids:0,gpu:0,startDist:g.dist,startSim:g.t};','window.__qaGpuPerf={active:true,frames:[],solids:0,gpu:0,mirrorWork:0,citizenCalls:0,citizenBuilds:0,uncached:window.__qaUncached===true,startDist:g.dist,startSim:g.t};');
 // Separate coarse stages in the intercepted QA fixture only; this does not change production code or force timing thresholds.
 profiled=patch(profiled," function draw(elapsed=1/60){"," function draw(elapsed=1/60){const qa=window.__qaGpuPerf?.active?window.__qaGpuPerf:null,qaDrawStart=nowMs();let qaStageStart=qaDrawStart;if(qa)qa.preDrawWork+=qaDrawStart-qa.frameStart;");
 profiled=patch(profiled,"  // Deterministic landscape: real-size water, woodland, fields, and settlements.","  if(qa){const n=nowMs();qa.setupWork+=n-qaStageStart;qaStageStart=n;}\n  // Deterministic landscape: real-size water, woodland, fields, and settlements.");
 profiled=patch(profiled,"  for(const path of E.footpathsNear(camera.x,camera.y,sight+20)){","  if(qa){const n=nowMs();qa.terrainWork+=n-qaStageStart;qaStageStart=n;}\n  for(const path of E.footpathsNear(camera.x,camera.y,sight+20)){");
 profiled=patch(profiled,"  if(oblique){add(pose.x,pose.y,()=>{const body=g.suspension","  if(qa){const n=nowMs();qa.worldWork+=n-qaStageStart;qaStageStart=n;qa.objects+=objects.length;}\n  if(oblique){add(pose.x,pose.y,()=>{const body=g.suspension");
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
 renderVehicleMesh=function(...args){const begin=nowMs();try{return qaVehicleOriginal.apply(this,args);}finally{qaRecord(args[0]?.recoveryFaces?"recoveryMesh":args[0]?.mirror?"vehicleMirror":"vehicleMain",begin);}};
 const qaPersonOriginal=paintCitizen3D;
 paintCitizen3D=function(...args){const begin=nowMs();try{return qaPersonOriginal.apply(this,args);}finally{qaRecord("pedestrianMain",begin);}};
 const depthRaw=paintDepthFaces;paintDepthFaces=function(...args){const begin=nowMs();try{return depthRaw.apply(this,args);}finally{qaRecord("depth",begin);}};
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

const browser=await chromium.launch({headless:true});
try{
 for(const variant of ["before","after","gpuBefore","gpuAfter"]){
 const enabled=false,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:mobile?3:1,hasTouch:mobile,isMobile:mobile}),p=await context.newPage();
 p.on('pageerror',e=>console.log('PAGE ERROR',e.message));await p.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-13T20:00:00Z');window.__qaAdaptive=true;let seed=12;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
 let fixture=profiled.replace(' window.__qaGpuStart=()=>{',' window.__qaGpuStart=()=>{g=E.fresh(window.__qaSolo?6:7,false,"city");g.x=13009;g.y=22119;g.a=-1.94;g.v=0;g.roadQuiz=null;g.worldT=Date.now()/1000;g.traffic=[];g.parkingScan=0;E.restoreTrailer(g,{});const loads=[["tarpan",384,-1,54,72],["zuk",384,-1,11,30],["jelcz",14471,1,14,270]].map(([model,road,dir,center,departed],i)=>{  const spec=E.classicProfile(model),r=E.roads[road],offset=dir<0?2.7:-2.7,p=E.lane(r,dir,center,offset),a=E.ang(r.a+(dir<0?Math.PI:0)),id="tow-sample-"+i,heavy=i===2;  const wreck={...E.orientedPoint(p.x,p.y,a,-11),a,kind:"car",road,model,id,dir,length:spec.length,width:spec.width,frontExtent:spec.length/2,damage:{severity:.44,side:1}};  return {id,heavy,wreck,at:g.worldT-40,lastAt:g.worldT,elapsed:31,departed,plan:{road,dir,center,offset,x:p.x,y:p.y,a,reverse:3,flip:heavy}}; }); if(window.__qaNear){const z=loads[0];z.departed=0;z.elapsed=14;z.crew=0;const point=E.orientedPoint(g.x,g.y,g.a,38,6);Object.assign(z.plan,point,{a:g.a});Object.assign(z.wreck,E.orientedPoint(point.x,point.y,g.a,-11),{a:g.a});}E.restoreRecoveryState(g,{damage:{severity:.44,side:1},npcRecovery:loads}); const rd=E.roads[14468],hit=E.projection(rd,g.x,g.y); const n={id:"oncoming-test",kind:"car",model:"zuk",road:rd.id,dir:1,d:hit.u-22,v:2,wait:0,color:"#345b42"}; const n2={...n,id:"follower-test",model:"syrena",d:n.d-36,color:"#ac8735"}; g.traffic.push(n,n2); zoom=4;constrained=true;quality=0;pressure=2;updateZoomLabel();resize();cameraState=null;clearInterpolation();');
 await p.addInitScript((kind)=>{window.__qaSolo=kind==='solo';window.__qaNear=false;if(!kind.startsWith('gpu')){const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){if(k==='webgl2')return null;return old.call(this,k,...args);};}},variant);
   if(variant.toLowerCase().includes('before'))await p.route('**/academy/driving-authored-renderer.js*',route=>route.fulfill({contentType:'application/javascript',body:readFileSync('scripts/reference-vehicles.js','utf8')}));
   await p.route('**/academy/gpu-gameplay-qa?*',route=>route.fulfill({contentType:'text/html',body:fixture}));
   try{
    await p.goto(base+'/academy/gpu-gameplay-qa?worldGpu=1',{waitUntil:'domcontentloaded'});
    await p.locator('#road-quiz-0').click({timeout:90000});
    await p.locator('#map').click();
    await p.evaluate(()=>window.__qaGpuStart());const throttle=await context.newCDPSession(p);await throttle.send('Emulation.setCPUThrottlingRate',{rate:6});
    await p.evaluate(()=>{window.__qaGpuPerf.frames.length=0;});const gas=await p.locator('[data-key="gas"]').boundingBox();
    const cdp=width<500?await context.newCDPSession(p):null;
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]});
    else await p.keyboard.down('ArrowUp');
    let sample;
    try{
     await p.waitForFunction(()=>{const q=window.__qaGpuPerf,adaptive=window.__qaAdaptive;return q.frames.length>=2&&(q.frames.at(-1).t-q.frames[0].t)>=2900;},null,{timeout:90000,polling:100});
     sample=await p.evaluate(()=>{const q=window.__qaGpuPerf;q.active=false;return q;});
    }finally{
     if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.keyboard.up('ArrowUp');
    }
    const end=sample.frames.at(-1),report={width,height,enabled,variant,citizenCalls:sample.citizenCalls,citizenBuilds:sample.citizenBuilds,mirrorWorkPerFrame:+(sample.mirrorWork/sample.frames.length).toFixed(2),stageMsPerFrame:Object.fromEntries(["preDrawWork","setupWork","terrainWork","worldWork","objectWork","hazeMirrorWork","weatherWork","drawWork","presentWork","miniWork"].map(k=>[k,+(sample[k]/sample.frames.length).toFixed(2)])),objectsPerFrame:+(sample.objects/sample.frames.length).toFixed(1),renderDetail:Object.fromEntries(Object.entries(sample.detail).map(([k,v])=>[k,{calls:v.calls,msPerFrame:+(v.work/sample.frames.length).toFixed(2),msPerCall:+(v.work/v.calls).toFixed(3)}])),frames:sample.frames.length,qualityCounts:sample.frames.reduce((a,f)=>(a[f.quality]=(a[f.quality]||0)+1,a),{}),simToWallRatio:+((end.sim-sample.frames[0].sim)/Math.max(.001,(end.t-sample.frames[0].t)/1000)).toFixed(3),simSeconds:+(end.sim-sample.startSim).toFixed(3),distanceM:+(end.dist-sample.startDist).toFixed(3),solidCalls:sample.solids,gpuDraws:sample.gpu,...stats(sample.frames)};
    assert.ok(report.distanceM>0&&sample.frames.every(f=>f.render==="ok"));
    console.log("WEST",width,variant,report.frames,report.distanceM,report.simToWallRatio,report.fps,report.p95WorkMs,report.objectsPerFrame,JSON.stringify(report.renderDetail),JSON.stringify(report.stageMsPerFrame));
    console.log('GPU GAMEPLAY PROFILE '+JSON.stringify(report));
    await p.screenshot({path:'/tmp/drive-public-probe-'+variant+'-'+width+'.png'});
   }finally{await context.close()}
 }
}finally{await browser.close()}
