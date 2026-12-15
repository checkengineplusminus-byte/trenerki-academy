import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
const host=process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787',html=readFileSync('public/academy/driving-world.html','utf8');
const capture=process.env.DRIVING_TEST_CAPTURE!=='0';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const software of [false,true]){
  const context=await browser.newContext({viewport:{width:1200,height:750}}),page=await context.newPage(),errors=[];
  page.setDefaultNavigationTimeout(120000);page.on('pageerror',e=>errors.push(e.stack));
  if(software)await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:get.call(this,kind,...args);};});
  await page.route(host+'/academy/material-gallery',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>body{margin:0;background:#cbd3d4;font:16px system-ui;color:#22333d}canvas{display:block}</style><canvas id="gallery" width="1200" height="750"></canvas><script src="/academy/driving-authored-mesh.js"></script><script src="/academy/driving-authored-renderer.js"></script>`}));
  await page.goto(host+'/academy/material-gallery');
  const result=await page.evaluate(()=>{
   const ctx=document.querySelector('canvas').getContext('2d'),M=DrivingAuthoredMesh,R=DrivingAuthoredRenderer,results=[];
   const probes=[{x:5,y:-8,w:7,h:16,height:12,color:'#8d9d89'},{x:-8,y:5,w:16,h:7,height:15,color:'#b0a28c'}];
   const lights=[{x:3,y:2,z:7,power:1},{x:-4,y:-2,z:8,power:.6}];
   for(const [index,id] of ['training-car','125p','autosan'].entries()){
    const S=id==='training-car'?M.trainingSpec:M.models[id].spec,scale=id==='autosan'?29:49,yaw=-2.35,left=index*400;
    const P=(x,y,z=0)=>[left+200+(-x*Math.sin(yaw)+y*Math.cos(yaw))*scale,345-((x*Math.cos(yaw)+y*Math.sin(yaw))*.44+z)*scale];
    const camera={width:1200,height:750,eye:{x:8,y:8,z:5},project:P,scaleAt:()=>scale,tilt:.44};
    function draw(materials,ambient,offset=0){
     ctx.clearRect(left,0,400,750);
     const Q=(x,y,z=0)=>{const q=P(x,y,z);q[1]+=offset;return q;};
     const ok=R.draw({ctx,camera:{...camera,project:Q},P:Q,oblique:true,preview:true,ambient,yaw,quality:1,sunlight:{level:ambient},weather:{rain:0},materials},0,0,0,{id},S.length,S.width,S.height,'#47717f',false,{id:'material-car-'+index});
     const data=ctx.getImageData(left,0,400,750).data;let pixels=0,brightness=0,hash=2166136261;
     for(let i=0;i<data.length;i+=4)if(data[i+3]){pixels++;brightness+=data[i]+data[i+1]+data[i+2];hash=Math.imul(hash^data[i],16777619);hash=Math.imul(hash^data[i+1],16777619);}
     return {ok,pixels,brightness:brightness/Math.max(1,pixels*3),hash:hash>>>0};
    }
    const plain=draw({},1),reflection=draw({probes,stamp:'facades'},1),dark=draw({},.28),lit=draw({probes,lights,stamp:'lamps'},.28);
    // Keep a day/night pair for visual review after the numeric comparisons.
    ctx.clearRect(left,0,400,750);
    const env={ctx,camera,P,oblique:true,preview:true,ambient:1,yaw,quality:1,sunlight:{level:1},weather:{rain:0},materials:{probes}};
    R.draw(env,0,0,0,{id},S.length,S.width,S.height,'#47717f',false,{id:'material-car-'+index});
    const Q=(x,y,z=0)=>{const q=P(x,y,z);q[1]+=340;return q;};
    R.draw({...env,camera:{...camera,project:Q},P:Q,ambient:.28,sunlight:{level:.1},materials:{probes,lights}},0,0,0,{id},S.length,S.width,S.height,'#47717f',false,{id:'material-car-'+index});
    ctx.fillStyle='#22333d';ctx.fillText(id+' — dzień / latarnie',left+16,24);results.push({id,plain,reflection,dark,lit});
   }
   return {results,state:R.status};
  });
  for(const r of result.results){
   assert.ok(r.plain.ok&&r.lit.ok&&r.plain.pixels>1500,r.id+' visible whole mesh');
   assert.notEqual(r.plain.hash,r.reflection.hash,r.id+' facade reflection changes real pixels');
   assert.ok(r.lit.brightness>r.dark.brightness+.2,r.id+' streetlight illuminates real pixels');
  }
  assert.equal(result.state.fallbacks,0);if(!software){assert.equal(result.state.error,null);assert.equal(result.state.state,'ready','GLSL compiles on WebGL2');}
  assert.deepEqual(errors,[]);if(capture)await page.screenshot({path:'/tmp/driving-vehicle-materials-'+(software?'cpu':'gpu')+'.png'});
  console.log('PASS MATERIAL GALLERY',software?'CPU':'GPU',JSON.stringify(result));await context.close();
 }
 // Exact game renderer with synthetic state, no accounts or stored progress.
 const marker=' function save(){';assert.equal(html.split(marker).length,2);
 const hook=` window.__sceneQA=(night,load)=>{
  const stamp=Date.parse(night?'2026-12-14T22:00:00Z':'2026-12-14T11:00:00Z');Date.now=()=>stamp;
  const index=E.R.vehicles.findIndex(v=>v.cat==='B+E'),plot=E.panelEstateCatalog.find(p=>p.horizontal),road=E.roads[plot.road];
  g=E.fresh(index,false,'city');syncCategory(index);Object.assign(g,E.lane(road,1,Math.max(8,plot.u-24)),{a:road.a,v:0,t:20,worldT:Date.parse(night?'2026-12-14T22:00:00Z':'2026-12-14T11:00:00Z')/1000,roadQuiz:null});E.restoreTrailer(g,{});roadQuizResult=null;
  zoom=4;pressure=load;quality=1;cameraState=null;sunlight=E.daylight(new Date(g.worldT*1000));weather=E.weatherAt(new Date(g.worldT*1000));lightAt=0;updateZoomLabel();resize();startQuizDue=false;running=false;clearInterpolation();hud();draw(0);
  const people=E.walkersNear(g,180,true).map(p=>({id:p.id,profile:citizenProfile(p,'#aabbcc')}));
  return {sky:!!streetMaterials.sky,grain:!!streetMaterials.grain,crowns:streetMaterials.trees.size,people,level:sunlight.level,render:canvas.dataset.render,source:globalThis.DrivingAuthoredRenderer?.status,buildings:E.urbanSitesNear(g.x,g.y,200).reduce((n,s)=>n+s.buildings.length,0)};
 };
 window.__slopeQA=(fraction)=>{
  const profile=E.roads.map(E.roadTerrain).find(p=>p&&p.grade>.044&&p.r.len>900);
  const road=profile.r,u=profile.buffer+profile.period*fraction;
  const index=E.defaultVehicle;g=E.fresh(index,false,'city');syncCategory(index);
  Object.assign(g,E.lane(road,1,u),{a:road.a,v:0,t:20,worldT:Date.parse('2026-12-14T11:00:00Z')/1000,roadQuiz:null});
  sunlight=E.daylight(new Date(g.worldT*1000));weather=E.weatherAt(new Date(g.worldT*1000));
  clearInterpolation();cameraState=null;resize();hud();draw(0);
  const cam=terrainCamera(chaseCamera(g.x,g.y,g.a,w,h,zoom,E.vehicle(index),quality,mobileDisplay),g,g.a);
  return {grade:cam.grade,expected:E.roadSlope(road,u,g.a),horizon:cam.horizon/h,road:road.name};
 };`;
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile}),page=await context.newPage(),errors=[];
  await context.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-14T11:00:00Z');});page.setDefaultNavigationTimeout(120000);page.on('pageerror',e=>errors.push(e.stack));
  await page.route(host+'/academy/scene-materials-test',r=>r.fulfill({contentType:'text/html',body:html.replace(marker,hook+marker)}));
  await page.goto(host+'/academy/scene-materials-test',{waitUntil:'domcontentloaded'});await page.locator('#road-quiz-0').click({timeout:90000});await page.locator('#road-quiz').waitFor({state:'hidden',timeout:15000});
  let day;
  for(const [name,night,load] of [['day',false,0],['night',true,0],['night-load',true,2]]){
   const report=await page.evaluate(([night,load])=>window.__sceneQA(night,load),[night,load]);
   await page.waitForTimeout(250);assert.equal(report.render,'ok');assert.ok(night?report.level<.05:report.level>.95);assert.ok(report.buildings>0);assert.deepEqual(errors,[]);
   assert.ok(report.sky&&report.grain&&report.crowns>0&&report.crowns<=24);
   if(name==='day')day=report;else if(name==='night-load'){
    const prev=new Map(day.people.map(p=>[String(p.id),p.profile]));for(const p of report.people)if(prev.has(String(p.id)))assert.deepEqual(p.profile,prev.get(String(p.id)),'same wardrobe across lighting and adaptive load');
   }
   if(capture)await page.screenshot({path:'/tmp/driving-vehicle-scene-'+name+'-'+(mobile?'phone':'desktop')+'.png'});
   console.log('PASS SCENE MATERIALS',mobile?'phone':'desktop',name,JSON.stringify({render:report.render,people:report.people.length,buildings:report.buildings,state:report.source}));
  }
  for(const fraction of [.25,.50,.75]){
   const hill=await page.evaluate(f=>window.__slopeQA(f),fraction);
   assert.ok(Math.abs(hill.grade-hill.expected)<.0002);
   assert.ok(fraction===.5?Math.abs(hill.horizon-.3)<.0002:fraction<.5?hill.horizon>.3:hill.horizon<.3);
   await page.waitForTimeout(250);
   if(capture)await page.screenshot({path:'/tmp/driving-vehicle-slope-'+fraction+'-'+(mobile?'phone':'desktop')+'.png'});
   assert.deepEqual(errors,[]);
  }
  await context.close();
 }
}finally{await browser.close();}
