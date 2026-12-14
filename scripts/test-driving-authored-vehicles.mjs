import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url);
const Mesh=require('../public/academy/driving-authored-mesh.js');
const models=Object.values(Mesh.models).filter(({spec})=>!spec.trackOnly);
assert.equal(models.length,15);assert.ok(Mesh.models.zuk);
for(const entry of models){const S=entry.spec;
for(const detail of ['high','low']){
 const model=entry.build(detail);assert.equal(model.parts.length,5);
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const part of model.parts){
  assert.equal(part.vertices.length,part.triangles*21);
  for(let i=0;i<part.vertices.length;i+=7){
   for(let j=0;j<3;j++){const v=part.vertices[i+j]+part.center[j];assert.ok(Number.isFinite(v));min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v);}
   assert.ok(Math.abs(Math.hypot(...part.vertices.slice(i+3,i+6))-1)<1e-5);
  }
 }
 assert.ok(Math.abs(max[0]-min[0]-S.length)<.005);assert.ok(Math.abs(max[1]-min[1]-S.width)<.005);
 assert.ok(Math.abs(max[2]-min[2]-S.height)<.005);assert.ok(min[2]>-.001);
 const wheels=model.parts.filter(p=>p.wheel);
 for(const side of [-1,1]){
  const f=wheels.find(p=>p.wheel.side===side&&p.wheel.front),r=wheels.find(p=>p.wheel.side===side&&!p.wheel.front);
  assert.ok(Math.abs(f.center[0]-r.center[0]-S.wheelbase)<1e-8);
  assert.ok(Math.abs(Math.abs(f.center[1])*2-S.frontTrack)<1e-8);assert.ok(Math.abs(Math.abs(r.center[1])*2-S.rearTrack)<1e-8);
 }
 console.log('PASS mesh',S.id,detail,model.triangles,'triangles',max.map((x,i)=>x-min[i]));
}
}
const engine=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(engine+';return worldEngine({population:false})')();
for(const entry of models){const S=entry.spec,v=E.R.vehicles.find(v=>v.model===S.id);assert.ok(v);
for(const k of ['length','width','height'])assert.equal(v[k],S[k]);
if(!Number.isFinite(S.curbMassKg)){console.log('PASS authored visual model matches engine dimensions',S.id);continue;}
for(const k of ['curbMassKg','payloadKg','wheelbase','frontTrack','rearTrack','turnCircleM','fuelCapacityL','consumptionL100km','powerKw','torqueNm','displacementCm3'])assert.equal(v.physical[k],S[k]);
const from=engine.indexOf('function authoredAcceleration('),to=engine.indexOf('function steer(g,k',from);
const dynamics=new Function(engine.slice(from,to)+';return {authoredAcceleration,authoredYaw};')();
let speed=0,t=0;
while(speed<100/3.6&&t<100){speed+=dynamics.authoredAcceleration(v,speed)*.025;t+=.025;}
assert.ok(Math.abs(t-S.zeroTo100Seconds)<.15);assert.ok(Math.abs(dynamics.authoredAcceleration(v,S.topKmh/3.6))<1e-8);
assert.ok(Mesh.steeringFor(S).innerAngle>Mesh.steeringFor(S).outerAngle);
console.log('PASS dynamics calibration',S.id,t,'s to 100 km/h');
const index=E.R.vehicles.findIndex(q=>q.model===S.id),state=E.fresh(index);
assert.equal(state.fuel,S.fuelCapacityL);assert.equal(state.fuelCapacity,S.fuelCapacityL);assert.equal(state.consumption,S.consumptionL100km);
E.F.advance(state,100000);assert.ok(Math.abs(state.fuel-(S.fuelCapacityL-S.consumptionL100km))<1e-8);
assert.ok(E.F.refuel(state,true,true));assert.equal(state.fuel,S.fuelCapacityL);assert.equal(state.gameLost,10);assert.equal(E.F.refuel(state,true,true),false);
state.fuel=S.fuelCapacityL/2;E.F.setVehicleFuel(state,E.vehicle(E.defaultVehicle));assert.equal(state.fuel,25);
E.F.setVehicleFuel(state,v);assert.equal(state.fuel,S.fuelCapacityL/2);
const old={fuel:42};E.F.setVehicleFuel(old,v,50);assert.ok(Math.abs(old.fuel-S.fuelCapacityL*.84)<1e-8);
const wheels=E.combinationWheels({x:0,y:0,a:0},v);assert.equal(wheels.length,4);
assert.ok(Math.abs(wheels[2].x-wheels[0].x-S.wheelbase)<1e-8);
assert.ok(Math.abs(wheels[3].y-wheels[2].y-S.frontTrack)<1e-8);
assert.ok(Math.abs(wheels[1].y-wheels[0].y-S.rearTrack)<1e-8);
console.log('PASS individual fuel, refuel cost, switching, migration and wheel contact points',S.id,S.fuelCapacityL,S.consumptionL100km);
}
// Force WebGL failure: test the real software rasterizer, not a simplified car.
{
 const source=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
 let lastImage=null;
 const fakeDocument={createElement(){return {width:1,height:1,addEventListener(){},getContext(kind){return kind==='webgl2'?null:{createImageData(w,h){return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(img){lastImage=img}};}};}};
 const root={DrivingAuthoredMesh:Mesh},R=new Function('document','globalThis',source+';return globalThis.DrivingAuthoredRenderer;')(fakeDocument,root);
 for(const {spec:S} of models){
  for(const yaw of [0,Math.PI/2,Math.PI]){
   const scale=28,env={ctx:{drawImage(){}},camera:{width:240,height:160,tilt:.36,eye:{x:-15*Math.cos(yaw),y:-15*Math.sin(yaw),z:5}},P:(x,y,z)=>[120+(-x*Math.sin(yaw)+y*Math.cos(yaw))*scale,110-((x*Math.cos(yaw)+y*Math.sin(yaw))*.36+z)*scale],preview:true,oblique:true,ambient:.7,yaw};
   assert.equal(R.draw(env,0,0,0,{id:S.id},S.length,S.width,S.height,'#d7a64b',false,null),true);
   let pixels=0;for(let i=3;i<lastImage.data.length;i+=4)if(lastImage.data[i]>0)pixels++;
   assert.ok(pixels>100,S.id+' software raster must render visible geometry');
  }
 }
 assert.equal(R.status.softwareDraws.garage,models.length*3);
 console.log('PASS 45 authored road meshes rendered without WebGL, including front/side/rear');
}
// Verify visible tyres on both axles, not merely a nonempty body silhouette.
{
 const rendererSource=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
 const marked=rendererSource.replace('let co=c.map(v=>Math.round(clamp(v*(mat===1?Math.max(factor,.55+.12*amb):factor),0,1)*255));','let co=part.wheel&&mat===1?(part.wheel.front?[255,0,0]:[0,255,0]):[0,0,128];');
 assert.notEqual(marked,rendererSource);
 let img;
 const doc={createElement(){return {width:1,height:1,addEventListener(){},getContext(k){return k==='webgl2'?null:{createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(a){img=a;}};}};}};
 const root={DrivingAuthoredMesh:Mesh},R=new Function('document','globalThis',marked+';return globalThis.DrivingAuthoredRenderer;')(doc,root);
 for(const id of ['126p','125p']){
  const S=Mesh.models[id].spec;
  for(const yaw of [Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,Math.PI*3/4,-Math.PI*3/4]){
   const scale=45,tilt=.36,env={ctx:{drawImage(){}},camera:{width:420,height:260,tilt,eye:{x:-15*Math.cos(yaw),y:-15*Math.sin(yaw),z:5}},P:(x,y,z)=>[210+(-x*Math.sin(yaw)+y*Math.cos(yaw))*scale,180-((x*Math.cos(yaw)+y*Math.sin(yaw))*tilt+z)*scale],preview:true,oblique:true,ambient:1,yaw,visualT:1796620000};
   assert.equal(R.draw(env,0,0,0,{id},S.length,S.width,S.height,'#d7a64b',false,{v:13}),true);
   let front=0,rear=0;
   for(let i=0;i<img.data.length;i+=4){if(img.data[i]>200&&img.data[i+1]<10)front++;if(img.data[i+1]>200&&img.data[i]<10)rear++;}
   assert.ok(front>15&&rear>15,id+' must show both axles '+yaw+' '+front+'/'+rear);
  }
  for(const actor of [{v:13},{v:13,d:800,dir:1},{v:13,d:800,dir:-1},{v:NaN},{progress:12345}]){
   const roll=R.wheelRoll({visualT:1796620000},S,false,actor);assert.ok(Number.isFinite(roll)&&Math.abs(roll)<=Math.PI*2);
  }
 }
 console.log('PASS Fiat 126p and 125p visible front/rear tyres and bounded wheel angles');
}
{
 const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
 const source=html.slice(html.indexOf('function bicycleMotion('),html.indexOf('  function renderVehicleMesh('));
 const {bicycleMotion,bicyclePedal,bicycleLeg}=new Function('citizenHash',source+';return {bicycleMotion,bicyclePedal,bicycleLeg};')(()=>0);
 for(const actor of [{id:'path',v:5,progress:0},{id:'road',v:5,d:0,dir:1},{id:'reverse-road',v:5,d:0,dir:-1}]){
  const m0=bicycleMotion(actor,1796620000),next={...actor,...(actor.progress!==undefined?{progress:.1}:{d:actor.dir*.1})},m1=bicycleMotion(next,1796620000.02);
  assert.ok(m1.crank<m0.crank&&m1.wheel<m0.wheel);
  assert.ok(bicyclePedal(m1.crank,-1)[2]<bicyclePedal(m0.crank,-1)[2]);
  assert.ok(Math.abs(m1.wheel/m1.crank-2.5)<1e-9);
  for(let i=0;i<40;i++)for(const side of [-1,1]){
   const a=i*Math.PI/20,leg=bicycleLeg([-.215,0,.93],a,side),other=bicyclePedal(a,-side);
   assert.ok(Math.abs(leg.pedal[0]+other[0]+.08)<1e-9&&Math.abs(leg.pedal[2]+other[2]-.78)<1e-9);
   assert.ok(Math.abs(leg.foot[2]-.045-(leg.pedal[2]+.015))<1e-9);
   assert.ok(leg.knee[0]>(leg.foot[0]-.215)/2&&[...leg.foot,...leg.knee].every(Number.isFinite));
  }
 }
 console.log('PASS forward bicycle wheel/crank motion, opposed pedals and shoe contact');
}

// Verify real light pixels on the same original meshes used by both renderers.
{
 const source=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
 let image;
 const doc={createElement(){return {width:1,height:1,addEventListener(){},getContext(k){return k==='webgl2'?null:{createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(a){image=a;}};}};}};
 const root={DrivingAuthoredMesh:Mesh},R=new Function('document','globalThis',source+';return globalThis.DrivingAuthoredRenderer;')(doc,root);
 for(const {spec:S} of models)for(const yaw of [0,Math.PI]){
  const env={ctx:{drawImage(){}},camera:{width:420,height:260,tilt:.16,eye:{x:-15*Math.cos(yaw),y:-15*Math.sin(yaw),z:3}},P:(x,y,z)=>[210+(-x*Math.sin(yaw)+y*Math.cos(yaw))*75,185-((x*Math.cos(yaw)+y*Math.sin(yaw))*.16+z)*75],preview:true,oblique:true,ambient:.4,yaw};
  const mask=lamps=>{assert.equal(R.draw({...env,indicators:lamps},0,0,0,{id:S.id},S.length,S.width,S.height,'#b4bfc7',false,null),true);const pixels=[];for(let i=0;i<image.data.length;i+=4)if(image.data[i]===255&&image.data[i+1]===172&&image.data[i+2]===35)pixels.push(i);return pixels;};
  const off=mask([0,0]),left=mask([1,0]),right=mask([0,1]),both=mask([1,1]);
  assert.equal(off.length,0);assert.ok(left.length>1&&right.length>1,S.id+' missing indicator '+yaw+' '+left.length+'/'+right.length);
  assert.equal(left.filter(p=>right.includes(p)).length,0);
  assert.equal(both.length,left.length+right.length);
 }
 console.log('PASS 15 authored road vehicles, front/rear, both directions, hazards and off phase');
}
{
 const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
 const src=html.slice(html.indexOf('function vehicleIndicatorState('),html.indexOf('  function renderVehicleMesh('));
 const E={hazardLights:g=>g.accident,blink:g=>g.on},state=new Function('E',src+';return vehicleIndicatorState;')(E);
 const env={visualT:.1,g:{signal:-1,on:true}};
 assert.deepEqual(state(env,true,null),[1,0]);
 assert.deepEqual(state({...env,g:{signal:1,on:true}},true,null),[0,1]);
 assert.deepEqual(state({...env,g:{signal:-1,on:false}},true,null),[0,0]);
 assert.deepEqual(state({...env,g:{signal:0,accident:true,on:true}},true,null),[1,1]);
 assert.deepEqual(state(env,false,{playerSignals:true}),[1,0]);
 assert.deepEqual(state(env,false,{junctionSignal:1}),[0,1]);
 assert.deepEqual(state({...env,visualT:.5},false,{signal:-1}),[0,0]);
 assert.deepEqual(state(env,false,{crashed:true}),[1,1]);
 assert.deepEqual(state({...env,preview:true},true,null),[0,0]);
 assert.deepEqual(state(env,false,{kind:'cycle',signal:1}),[0,0]);
 console.log('PASS shared player/NPC/trailer/mirror indicator state and off phase');
}

// Turn signals must be visible on the trailer itself, not only the towing
// vehicle. Exercise both render paths, all directions, blink-off and hazards.
{
 const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
 const E={practiceElevation:()=>0,practiceGradient:()=>0,vehicleLighting:()=>({rear:false,front:false,colour:"#ffffff"}),hazardLights:g=>!!g.accident,blink:g=>!!g.on};
 const source=html.slice(html.indexOf("function vehicleIndicatorState("),html.indexOf(" function previewVehicle("));
 const {vehicleIndicatorState,trailerLampActor,renderVehicleMesh}=new Function("E","globalThis",source+";return {vehicleIndicatorState,trailerLampActor,renderVehicleMesh};")(E,{DrivingAuthoredRenderer:null});
 const combinations=[{cat:"B+E",type:"motorcar",width:1.9},{cat:"C+E",type:"hgv",width:2.5},{cat:"D+E",type:"bus",width:2.5},{cat:"T",type:"agricultural",width:2.4}];
 for(const v of combinations)for(const scenario of ["player","npc","hazard"])for(const dir of [-1,1])for(const active of [false,true]){
  const g={signal:dir,on:active,accident:scenario==="hazard",worldT:active?.1:.5},actor=scenario==="npc"?{id:"npc",junctionSignal:dir}:null,geo={bodyLength:4,bodyOffset:2.7,axleDistance:3};
  const tail=trailerLampActor(g,actor,v,geo),expected=active?(scenario==="hazard"?[1,1]:dir===-1?[1,0]:[0,1]):[0,0];
  assert.deepEqual(vehicleIndicatorState({g,visualT:.73},scenario!=="npc",actor),expected);
  assert.deepEqual(vehicleIndicatorState({g,visualT:.12},false,tail),expected);
  for(const mirror of [false,true]){
   const polygons=[],ctx={beginPath(){},moveTo(){},lineTo(){},stroke(){}},project=(x,y,z)=>[150+y*30,120-z*30-x*5];
   const env={materials:{lights:[],probes:[],stamp:"isolated-no-lamps"},ctx,camera:{scaleAt:()=>30,tilt:.36,eye:{x:-12,y:0,z:4},depthCos:.94,depthSin:.36},P:project,ambient:.85,shade:x=>x,polygon:(pts,col)=>polygons.push({pts,col}),clipPolygon:mirror?(pts,col)=>polygons.push({pts:pts.map(p=>project(...p)),col}):undefined,mirror,oblique:true,yaw:0,quality:1,weather:{},sunlight:{level:1},g,visualT:.7,glow(){}};
   renderVehicleMesh(env,0,0,0,{style:"trailer",color:"#a5bbc9"},geo.bodyLength,v.width,tail.height,"#a5bbc9",false,tail);
   assert.equal(polygons.filter(p=>p.col==="#ffac23").length,expected.reduce((x,y)=>x+y,0)*(v.type==="hgv"?4:3),v.cat+" "+scenario+" "+dir+" "+active+" "+mirror);
  }
 }
 assert.match(html,/if\(player&&selected\.trailer\)\{trainingVehicle\(x,y,a,selected\);return;\}/);
 console.log("PASS 96 trailer lamp cases (four combinations, player/NPC/hazards, both blink phases and mirror/main paths)");
}
{
 const rendererSource=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
 let img;
 const doc={createElement(){return {width:1,height:1,addEventListener(){},getContext(k){return k==='webgl2'?null:{createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(a){img=a;}};}};}};
 const root={DrivingAuthoredMesh:Mesh},R=new Function('document','globalThis',rendererSource+';return globalThis.DrivingAuthoredRenderer;')(doc,root);
 for(const {spec:S} of models)for(const side of [-1,1]){
  const yaw=-side*Math.PI/2,scale=70,env={ctx:{drawImage(){}},camera:{width:480,height:280,tilt:.2,eye:{x:-15*Math.cos(yaw),y:-15*Math.sin(yaw),z:3}},P:(x,y,z)=>[240+(-x*Math.sin(yaw)+y*Math.cos(yaw))*scale,200-((x*Math.cos(yaw)+y*Math.sin(yaw))*.2+z)*scale],preview:true,oblique:true,ambient:.9,yaw};
  const mask=indicators=>{assert.equal(R.draw({...env,indicators},0,0,0,{id:S.id},S.length,S.width,S.height,'#b4bfc7',false,null),true);let n=0;for(let i=0;i<img.data.length;i+=4)if(img.data[i]===255&&img.data[i+1]===172&&img.data[i+2]===35)n++;return n;};
  assert.equal(mask([0,0]),0);assert.ok(mask(side<0?[1,0]:[0,1])>5,S.id+" side repeater "+side);
 }
 console.log("PASS visible side indicator pixels on both sides of 15 authored road vehicles");
}

// An occupied cabin must visibly differ from a parked, empty model, and
// actual perspective driving renders must light the correct side independently.
{
 const h=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
 const rendererSource=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
 const chase=new Function(h.slice(h.indexOf(' function chaseCamera('),h.indexOf(' function draw(elapsed'))+';return chaseCamera;')();
 let img;
 const doc={createElement(){return {width:1,height:1,addEventListener(){},getContext(k){return k==='webgl2'?null:{createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(a){img=a;}};}};}};
 const root={DrivingAuthoredMesh:Mesh},R=new Function('document','globalThis',rendererSource+';return globalThis.DrivingAuthoredRenderer;')(doc,root);
 for(const {spec:S,build} of models){
  const body=build('low').parts[0].vertices;
  // Horizontal interior floor spans the central passenger cell.
  let floorArea=0;
  for(let i=0;i<body.length;i+=21)if(body[i+6]===13&&Math.abs(body[i+2]-body[i+9])<1e-5&&Math.abs(body[i+2]-body[i+16])<1e-5&&body[i+2]<.35){
   floorArea+=Math.abs((body[i+7]-body[i])*(body[i+15]-body[i+1])-(body[i+8]-body[i+1])*(body[i+14]-body[i]))/2;
  }
  assert.ok(floorArea>S.length*S.width*.25,S.id+' opaque lower cabin coverage '+floorArea);
  for(const width of [390,1280]){
   const camera=chase(0,0,0,width,760,4,S,1,width<500);
   const env={ctx:{drawImage(){}},camera,P:camera.project,oblique:true,yaw:0,ambient:.9,visualT:1796620000,g:{}};
   for(const a of [Math.PI*.75,Math.PI]){
    const draw=(actor,indicators)=>{assert.equal(R.draw({...env,indicators},0,0,a,{id:S.id},S.length,S.width,S.height,'#b5c2cc',false,actor),true);return img.data.slice();};
    const parked=draw({id:'driver-check',site:'garage',v:3},[0,0]),driver=draw({id:'driver-check',v:3},[0,0]);
    let difference=0;for(let i=0;i<driver.length;i+=4)if(Math.abs(parked[i]-driver[i])+Math.abs(parked[i+1]-driver[i+1])+Math.abs(parked[i+2]-driver[i+2])>16)difference++;
    assert.ok(difference>8,S.id+' driver must be visible '+width+' '+a+' '+difference);
    const mask=data=>{let n=0;for(let i=0;i<data.length;i+=4)if(data[i]===255&&data[i+1]===172&&data[i+2]===35)n++;return n;};
    assert.equal(mask(driver),0);
    if(a===Math.PI){assert.ok(mask(draw({id:'driver-check',v:3},[1,0]))>1);assert.ok(mask(draw({id:'driver-check',v:3},[0,1]))>1);}
   }
  }
 }
 console.log('PASS closed floors, visible cabin occupants and real perspective indicator pixels on 15 road models / mobile and desktop');
}

// Rail assets never enter the road licence catalog. Verify the complete
// 105Na body, eight steel wheels, raised pantograph, track gauge, line IDs,
// scheduled paths, exact collision size and the actual software rasterizer.
{
 const entry=Mesh.models.konstal105na,S=entry.spec;assert.ok(S.trackOnly);assert.equal(S.length,13.5);assert.equal(S.width,2.4);assert.equal(S.height,3.06);assert.equal(S.railGauge,1.435);
 assert.ok(!E.R.vehicles.some(v=>v.model===S.id));assert.equal(E.classicProfile(S.id).trackOnly,true);
 for(const detail of ["high","low"]){
  const m=entry.build(detail),wheels=m.parts.filter(p=>p.wheel),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.equal(wheels.length,8);assert.equal(new Set(wheels.map(w=>w.center[0])).size,4);
  for(const w of wheels)assert.ok(Math.abs(Math.abs(w.center[1])*2-S.railGauge)<1e-8);
  for(const part of m.parts){assert.equal(part.vertices.length,part.triangles*21);for(let i=0;i<part.vertices.length;i+=7){assert.ok(Math.abs(Math.hypot(...part.vertices.slice(i+3,i+6))-1)<1e-5);for(let k=0;k<3;k++){const v=part.vertices[i+k]+part.center[k];assert.ok(Number.isFinite(v));min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);}}}
  assert.ok(Math.abs(max[0]-min[0]-S.length)<.005&&Math.abs(max[1]-min[1]-S.width)<.005&&Math.abs(max[2]-S.pantographHeight)<.005);
  const body=m.parts[0].vertices;assert.ok(body.some((v,i)=>i%7===2&&v>4.7));assert.ok(body.some((v,i)=>i%7===6&&v===4));
 }
 const source=readFileSync(new URL("../public/academy/driving-authored-renderer.js",import.meta.url),"utf8");let lastImage=null;
 const doc={createElement(){return {width:1,height:1,addEventListener(){},getContext(k){return k==="webgl2"?null:{createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(img){lastImage=img;}};}};}};
 const root={DrivingAuthoredMesh:Mesh},R=new Function("document","globalThis",source+";return globalThis.DrivingAuthoredRenderer;")(doc,root);
 let draws=0;
 for(const size of [[390,260],[800,420],[140,100]])for(const yaw of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5]){
  const [w,h]=size,scale=Math.min(65,w*.74/(S.length+S.width*.5),h*.74/(S.pantographHeight+S.length*.15));
  const env={ctx:{drawImage(){}},camera:{width:w,height:h,tilt:.30,eye:{x:-20*Math.cos(yaw),y:-20*Math.sin(yaw),z:6}},P:(x,y,z)=>[w*.5+(-x*Math.sin(yaw)+y*Math.cos(yaw))*scale,h*.77-((x*Math.cos(yaw)+y*Math.sin(yaw))*.30+z)*scale],preview:true,oblique:true,ambient:.7,yaw};
  lastImage=null;assert.equal(R.draw(env,0,0,0,{id:S.id},S.length,S.width,S.height,"#a63835",false,{name:"12",v:4}),true);
  assert.ok(lastImage);let pixels=0;for(let i=3;i<lastImage.data.length;i+=4)if(lastImage.data[i])pixels++;assert.ok(pixels>100);draws++;
 }
 for(let i=1;i<=12;i++)assert.ok(Mesh.registrationPart(S,"line:"+i).triangles>0);
 const ids=new Set();let cases=0;
 for(const line of E.tramLines)for(const offset of [0,line.cycle/2]){
  const initial=E.tramAt(line,0,offset);ids.add(initial.id);
  for(let i=0;i<100;i++){const n=E.tramAt(line,line.cycle*i/100,offset);assert.ok(n&&n.id===initial.id&&n.model===S.id&&n.trackOnly);assert.equal(E.actorLength(n),S.length);assert.equal(E.actorWidth(n),S.width);assert.ok(Math.abs(Math.abs(n.x-line.x)-2.2)<1e-7&&n.y>=line.y0-1e-7&&n.y<=line.y1+1e-7);cases++;}
 }
 assert.equal(ids.size,24);assert.equal(cases,2400);assert.equal(draws,15);
 assert.ok(E.parkedCars.every(p=>!!E.classicProfile(p.model)));
 console.log("PASS Konstal 105Na: eight rail wheels, pantograph and two LODs; "+draws+" render cases and "+cases+" fixed-ID rail positions; all parked models assigned.");
}

// Curved body surfaces must remain visible at a realistic mobile size,
 // including when Safari falls back to the software renderer. Require many
 // smoothly varying paint shades rather than a handful of flat triangles.
{
 const source=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');let img=null;
 const doc={createElement(){return {width:1,height:1,addEventListener(){},getContext(k){return k==='webgl2'?null:{createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(a){img=a;}};}};}};
 const root={DrivingAuthoredMesh:Mesh},R=new Function('document','globalThis',source+';return globalThis.DrivingAuthoredRenderer;')(doc,root);
 let cases=0;
 for(const entry of models){const S=entry.spec;
  for(const yaw of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5]){
   const w=390,h=260,k=Math.min(65,280/(S.length+S.width*.6),170/S.height),env={ctx:{drawImage(){}},camera:{width:w,height:h,tilt:.30,eye:{x:-12*Math.cos(yaw),y:-12*Math.sin(yaw),z:5}},P:(x,y,z)=>[w*.5+(-x*Math.sin(yaw)+y*Math.cos(yaw))*k,h*.77-((x*Math.cos(yaw)+y*Math.sin(yaw))*.30+z)*k],preview:true,oblique:true,ambient:.7,yaw};
   img=null;assert.ok(R.draw(env,0,0,0,{id:S.id},S.length,S.width,S.height,'#d7a64b',false,null)&&img,S.id);
   let pixels=0;const shades=new Set();for(let i=0;i<img.data.length;i+=4){const r=img.data[i],g=img.data[i+1],b=img.data[i+2],a=img.data[i+3];if(a)pixels++;if(a&&r>g*1.18&&g>b*1.6)shades.add(r+':'+g+':'+b);}
   assert.ok(pixels>100&&shades.size>=100,S.id+' curved mobile body shading: '+shades.size);cases++;
  }
 }
 assert.equal(cases,models.length*5);console.log('PASS '+cases+' rounded car body and smooth software shading views');
}

if(process.argv.includes('--geometry-only'))process.exit(0);
const {chromium}=await import('playwright');
mkdirSync('/tmp/driving-authored-qa',{recursive:true});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__authoredQA={engine:E,game:()=>g,chase:chaseCamera,preview:previewVehicle,select(index){Object.assign(g,E.fresh(index),{roadQuiz:null});clearInterpolation();cameraState=null;roadQuizHud();}};function save(){');
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const viewport of [{width:1280,height:800},{width:390,height:760}]){
  const mobile=viewport.width<500,context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/academy/authored-qa',r=>r.fulfill({contentType:'text/html',body:html}));
  await page.goto('http://127.0.0.1:8787/academy/authored-qa');
  await page.waitForFunction(()=>!!window.DrivingAuthoredRenderer&&!!window.__authoredQA);
  // An isolated window has no opaque object behind it. It must still hide
  // asphalt outside the vehicle compositor, while normal windows reveal occupants.
  const glazing=await page.evaluate(()=>{
   const R=DrivingAuthoredRenderer,M=DrivingAuthoredMesh,id="__qa-glazing",S={...M.models["126p"].spec,id},vertices=[];
   for(const p of [[0,-.45,.40],[0,.45,.40],[0,.45,1.0],[0,-.45,.40],[0,.45,1.0],[0,-.45,1.0]])vertices.push(...p,-1,0,0,4);
   M.models[id]={spec:S,build:()=>({spec:S,transparentGlass:true,parts:[{center:[0,0,0],wheel:null,vertices:new Float32Array(vertices)}]})};
   const results=[];
   try{
    for(const scale of [10,14,18,12,16]){
     const cv=document.createElement("canvas");cv.width=200;cv.height=140;const ctx=cv.getContext("2d");
     const env={ctx,camera:{width:200,height:140,tilt:.36,eye:{x:-15,y:0,z:4}},P:(x,y,z)=>[100+y*scale,100-(x*.36+z)*scale],preview:true,oblique:true,yaw:0,ambient:1};
     const drawn=R.draw(env,0,0,0,{id},S.length,S.width,S.height,"#b0b0b0",false,null);
     const alpha=ctx.getImageData(100,Math.round(100-.7*scale),1,1).data[3];
     results.push({scale,drawn,alpha});
    }
   }finally{delete M.models[id];}
   return {results,state:R.status.state,error:R.status.error};
  });
  for(const sample of glazing.results)assert.ok(sample.drawn&&sample.alpha===255,"Window exposes map: "+JSON.stringify(glazing));
  console.log("PASS isolated glazing alpha across five changing raster sizes",JSON.stringify(glazing));
  for(const entry of models){const S=entry.spec;
  const result=await page.evaluate(id=>{
   const R=DrivingAuthoredRenderer,Q=__authoredQA,E=Q.engine,S=DrivingAuthoredMesh.models[id].spec,profile=E.classicProfile(S.id);
   const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=540;
   const c=sheet.getContext('2d');c.fillStyle='#26343e';c.fillRect(0,0,1500,540);
   const failures=[],counts={garage:0,main:0,left:0,right:0},hashes=new Set();
   function draw(kind,k,camera,P,x,y,a,w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');
    const env={ctx,camera,P,oblique:true,preview:kind==='garage',mirror:kind==='left'||kind==='right',yaw:camera.heading||0,ambient:k===4?.48:1,sunlight:{level:k===4?.48:1},weather:{rain:k===3?.3:0},visualT:0,g:{},quality:1};
    const drawn=R.draw(env,x,y,a,profile,S.length,S.width,S.height,profile.color,false,{braking:k===3,steering:k===2?.7:0});
    let visible=0;const data=ctx.getImageData(0,0,w,h).data;for(let i=3;i<data.length;i+=4)if(data[i]>20)visible++;
    if(!drawn||visible<(kind==='garage'||kind==='main'?100:8))failures.push({kind,k,drawn,visible,error:R.status.error});else counts[kind]++;
    if(kind==='garage')hashes.add(cv.toDataURL());return cv;
   }
   for(let k=0;k<5;k++){
    const a=[Math.PI,Math.PI*.75,Math.PI*.5,Math.PI*.25,0][k],x=k*300+5;
    const scale=Math.min(62,240/(S.length+S.width*.5),125/(S.height+S.length*.2));
    const garage=draw('garage',k,{tilt:.36,heading:a,width:290,height:180,eye:{x:-20*Math.cos(a),y:-20*Math.sin(a),z:8}},(x,y,z)=>[145+(-x*Math.sin(a)+y*Math.cos(a))*scale,145-((x*Math.cos(a)+y*Math.sin(a))*.36+z)*scale],0,0,0,290,180);
    const cam=Q.chase(0,0,0,290,180,4,{length:S.length,width:S.width,height:S.height},1,false);
    const main=draw('main',k,{...cam,heading:0},cam.project,0,0,a,290,180);
    c.fillStyle='#7d8d95';c.fillRect(x,22,290,180);c.drawImage(garage,x,22);
    c.fillStyle='#637d85';c.fillRect(x,209,290,180);c.drawImage(main,x,209);
    for(const side of [-1,1]){
     const v=E.sideMirror({x:0,y:0,a:0},side,S.width,140,100),camera={viewDepth:(x,y)=>v.depth(x,y),near:.35,heading:v.heading,width:140,height:100,eye:v.origin};
     const img=draw(side<0?'left':'right',k,camera,v.project,-9,side*4.5,a,140,100),sx=x+(side>0?150:0);
     c.fillStyle='#758a8c';c.fillRect(sx,396,140,100);c.drawImage(img,sx,396);
    }
    c.fillStyle='#ffffff';c.font='14px system-ui';c.fillText('View '+(k+1),x+2,16);
   }
   return {failures,counts,distinct:hashes.size,status:R.status,atlas:sheet.toDataURL('image/png').split(',')[1]};
  },S.id);
  writeFileSync('/tmp/driving-authored-qa/atlas-'+S.id+'-'+viewport.width+'.png',Buffer.from(result.atlas,'base64'));
  console.log(JSON.stringify({id:S.id,viewport,failures:result.failures,counts:result.counts,distinct:result.distinct,status:result.status}));
  assert.deepEqual(result.failures,[]);assert.equal(result.distinct,5);
  for(const k of ['garage','main','left','right'])assert.equal(result.counts[k],5);
  if(await page.locator('#road-quiz-0').isVisible())await page.locator('#road-quiz-0').click();
  const before=await page.evaluate(()=>DrivingAuthoredRenderer.status.draws.main);
  await page.evaluate(id=>{const Q=__authoredQA,i=Q.engine.R.vehicles.findIndex(v=>v.model===id);Q.select(i);},S.id);
  await page.waitForFunction(n=>DrivingAuthoredRenderer.status.draws.main>n+2,before);
  const fuel=await page.evaluate(()=>({fuel:__authoredQA.game().fuel,capacity:__authoredQA.game().fuelCapacity,rate:__authoredQA.game().consumption}));
  if(Number.isFinite(S.fuelCapacityL)){assert.equal(fuel.fuel,S.fuelCapacityL);assert.equal(fuel.capacity,S.fuelCapacityL);assert.equal(fuel.rate,S.consumptionL100km);
  await page.waitForFunction(cap=>document.getElementById('fuel').textContent===cap.toFixed(1).replace('.',',')+' l',S.fuelCapacityL);}
  await page.screenshot({path:'/tmp/driving-authored-qa/driving-'+S.id+'-'+viewport.width+'.png'});
  await page.locator('#garage-toggle').click();await page.locator('#garage-panel').waitFor({state:'visible'});
  await page.screenshot({path:'/tmp/driving-authored-qa/garage-'+S.id+'-'+viewport.width+'.png'});
  await page.locator('#garage-close').click();
  }
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close();}
