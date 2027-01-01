import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const src=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(src+';return worldEngine({population:false});')();
const Mesh=require('../public/academy/driving-authored-mesh.js');
const actor={x:100,y:100,a:0,length:4.5,width:1.8,massKg:1200};
for(const angle of [0,Math.PI/2,Math.PI]){
 const n={...actor,x:angle===Math.PI/2?100:104.4,y:angle===Math.PI/2?101.7:100,a:angle,v:0};
 let prior=-1;
 for(const speed of [5,15,30,50,90,130]){
  const collision=E.impactRecord({...actor,v:speed/3.6},n);
  assert.ok(collision.a.severity>=prior);prior=collision.a.severity;
  assert.ok(collision.energyKJ>=0&&Number.isFinite(collision.energyKJ));
 }
}
const rear=E.impactRecord({...actor,v:50/3.6},{...actor,x:104.4,v:0});
const frontal=E.impactRecord({...actor,v:50/3.6},{...actor,x:104.4,a:Math.PI,v:50/3.6});
const convoy=E.impactRecord({...actor,v:50/3.6},{...actor,x:104.4,v:50/3.6});
assert.ok(frontal.energyKJ>rear.energyKJ*3.99);
assert.ok(frontal.a.severity>rear.a.severity);
assert.equal(convoy.energyKJ,0);
assert.ok(Math.abs(rear.b.angle)>3.1,'rear impact must deform the back');
const lorry=E.impactRecord({...actor,v:50/3.6},{...actor,x:104.4,massKg:18000});
assert.ok(lorry.a.severity>lorry.b.severity*5,'mass-dependent crush');
for(const angle of [0,Math.PI/2,-Math.PI/2,Math.PI]){
 const contact=[Math.cos(angle)*2,Math.sin(angle)*.8,.7];
 const d={angle,severity:.9},damaged=Mesh.deformBody(contact,4.5,1.8,1.5,d);
 assert.ok(damaged.every(Number.isFinite));
 assert.ok((damaged[0]-contact[0])*Math.cos(angle)+(damaged[1]-contact[1])*Math.sin(angle)<-.2);
 const other=[-contact[0],-contact[1],.7];
 assert.deepEqual(Mesh.deformBody(other,4.5,1.8,1.5,d),other,'opposite end remains unchanged');
}
const B=E.defaultVehicle,road=E.roads.find(r=>r.len>700&&!r.oneway&&!r.station&&!r.feature.closed);
let priorSeverity=-1,priorDebris=-1;
for(const speed of [5,20,50,100]){
 const g=E.fresh(B);Object.assign(g,E.lane(road,1,250),{a:road.a,v:speed/3.6,worldT:50,t:20,roadQuiz:null});
 const hit={id:'impact-target',kind:'car',model:'125p',road:road.id,dir:1,d:254.4,v:0,wait:0};g.traffic=[hit];
 g.braking=speed>=50;
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,hit);
 const c=g.accident.contact;
 assert.equal(c.v,speed/3.6);assert.equal(c.other,0);assert.equal(c.braking,speed>=50);
 assert.ok(c.normal>0&&Math.abs(c.angle)<.01&&Math.abs(c.relativeAngle)<.01);
 assert.ok(g.damage.severity>priorSeverity);priorSeverity=g.damage.severity;
 assert.ok(g.damage.at===50&&Number.isFinite(g.damage.angle));
 assert.ok(hit.damage&&Math.abs(hit.damage.angle)>3);
 assert.equal(g.v,0);assert.ok(g.accident.impact&&E.accidentQuestion(g));
 const effect=E.impactEffects(g,50.25);
 assert.ok(effect.debris.length>=priorDebris);priorDebris=effect.debris.length;
 assert.ok(effect.debris.length<=90);
 assert.deepEqual(E.impactEffects(g,50.25),effect,'repeatable debris positions');
 for(const p of effect.debris)assert.ok([p.x,p.y,p.z,p.size].every(Number.isFinite)&&p.z>=0);
 assert.equal(E.impactEffects(g,90).debris.length,0);
 const saved=JSON.parse(JSON.stringify(g)),restored=E.fresh(B);
 Object.assign(restored,{x:g.x,y:g.y,a:g.a,worldT:50});E.restoreRecoveryState(restored,saved);
 assert.deepEqual(restored.damage,g.damage);
 const traffic=E.fresh(B);Object.assign(traffic,{x:g.x,y:g.y,a:g.a,worldT:50});
 E.restoreNearbyTraffic(traffic,{worldT:50,nearTraffic:E.nearbyTrafficSave(g)});
 assert.deepEqual(traffic.traffic[0].damage,hit.damage);
 console.log(JSON.stringify({speed,severity:g.damage.severity,relativeKmh:g.accident.impact.speedKmh,debris:effect.debris.length,energyKJ:g.accident.impact.energyKJ}));
}
const bad=E.cleanDamage({severity:Infinity});assert.equal(bad,null);
assert.deepEqual(E.cleanDamage({severity:.6,side:-1}),{severity:.6,side:-1});
console.log('PASS impact energy, closing speed, mass, directional deformation, bounded fragments and damage persistence.');
// A wall is not a second light car. It must absorb much less of the impact.
{
 const h=E.homeAccesses[0],b=h.building;
 const wall=b.frontFace===0?{x:b.x+b.w/2,y:b.y}:b.frontFace===1?{x:b.x+b.w,y:b.y+b.h/2}:b.frontFace===2?{x:b.x+b.w/2,y:b.y+b.h}:{x:b.x,y:b.y+b.h/2};
 const heading=Math.atan2(wall.y-h.target.y,wall.x-h.target.x),g=E.fresh(B);
 Object.assign(g,{x:wall.x-Math.cos(heading)*2.4,y:wall.y-Math.sin(heading)*2.4,a:heading,v:70/3.6,worldT:50,t:20,roadQuiz:null});
 for(let i=0;i<10&&!g.accident;i++)E.step(g,{gas:true},.025,false);
 assert.ok(g.accident?.impact&&g.damage.severity>.6,'high-speed wall impact must damage the car');
 assert.equal(g.v,0);assert.equal(g.accident.wreck,undefined,'a building cannot become a towable car');
 console.log('PASS speed-dependent damage against a solid wall.');
}
// A settled damaged vehicle should retain its finished CPU image, while a
// changed light, impact side or moving vehicle must repaint immediately.
{
 const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
 const from=html.indexOf(' function chaseCamera('),to=html.indexOf(' // Batch the road surface',from);
 const chase=new Function(html.slice(from,to)+';return chaseCamera;')(),root={DrivingAuthoredMesh:Mesh};
 let uploads=0;
 const doc={createElement(){return {getContext(k){if(k==='webgl2')return null;return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){uploads++}};}};}};
 const src=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
 new Function('document','globalThis',src)(doc,root);
 const R=root.DrivingAuthoredRenderer,m=E.classicProfile('125p'),camera=chase(0,0,0,1363,795,4,E.vehicle(B),0,false);
 const env={ctx:{drawImage(){}},camera,P:camera.project,oblique:true,ambient:1,yaw:0,sunlight:{level:1},weather:{rain:0},quality:0,pressure:2,dpr:.36,indicators:[0,0],visualT:100};
 const n={kind:'car',model:'125p',id:'retained-wreck',v:0,crashed:true,damage:{severity:.8,angle:0,at:1}};
 const draw=()=>assert.ok(R.draw(env,18,1,0,m,m.length,m.width,m.height,'#376143',false,n));
 draw();const first=uploads;draw();assert.equal(uploads,first);
 for(const change of [()=>n.damage.angle=Math.PI,()=>n.damage.severity=.6,()=>n.braking=true,()=>env.indicators=[0,1]]){
  const before=uploads;change();draw();assert.equal(uploads,before+1);
 }
 n.v=2;const before=uploads;draw();draw();assert.equal(uploads,before+2);
 console.log('PASS settled damaged raster reuse and live invalidation.');
}

for(const entry of Object.values(Mesh.models))for(const part of entry.build('low').parts.filter(p=>p.wheel)){
 const S=entry.spec,moved=Mesh.deformWheel(part.center,S.length,S.width,S.height,{severity:.98,angle:0});
 assert.equal(moved[2],part.center[2],'a crushed axle must leave its tyre on the ground');
}
console.log('PASS damaged axle heights across all authored vehicles.');

// Start from real contact, save in the first-aid flow, and finish at an
// unobstructed exit in the same vehicle. An ordinary bump stays in place.
for(const category of ['B','B+E','C+E'])for(const speed of [8,115]){
 const index=E.R.vehicles.findIndex(v=>v.cat===category&&!v.model),g=E.fresh(index);
 Object.assign(g,E.lane(road,1,240),{a:road.a,v:speed/3.6,worldT:200,t:20,dist:1217,legalPoints:8,earned:65,fuel:21,roadQuiz:null});
 E.restoreTrailer(g,{});E.startMission(g,1);
 const pose={x:g.x,y:g.y,a:g.a},target={id:'bridge-impact',kind:'car',model:'125p',road:road.id,dir:1,d:240+E.playerLength(g)/2+2,v:0};
 g.traffic=[target];E.startAccident(g,pose,()=>.3,target);
 assert.ok(g.accident.wreck.damage&&target.damage.severity>0);
 assert.ok(Math.cos(g.damage.angle)*Math.cos(target.damage.angle)<0);
 const service=E.needsWorkshop(g);
 if(category==='B'&&speed>100)assert.equal(service,true);
 if(speed<10)assert.equal(service,false);
 const state=JSON.parse(JSON.stringify(g)),restored=E.fresh(index);
 Object.assign(restored,state);E.restoreAccidentQuiz(restored);E.restoreTrailer(restored,state);
 restored.suspension={heave:-.15,roll:.12,pitch:.08};restored.surfaceContacts=['old-pothole:0'];restored.surfaceWarning='Uszkodzone koło';
 assert.equal(E.needsWorkshop(restored),service);
 for(let i=0;i<3;i++){E.answerAccident(restored,restored.accident.orders[i].indexOf(0));E.nextAccidentQuestion(restored);}
 const bank=restored.bank,mission=JSON.stringify(restored.mission);
 E.tickAccident(restored,5);
 assert.equal(restored.accident,null);assert.equal(restored.index,index);assert.equal(restored.v,0);
 assert.deepEqual([restored.dist,restored.legalPoints,restored.earned,restored.fuel,restored.bank],[1217,8,65,21,bank]);
 assert.equal(JSON.stringify(restored.mission),mission);
 if(service){
  const loc=E.locate(restored.x,restored.y,restored.a);
  assert.equal(loc.r.feature.siteId,E.salvageYard.id);
  assert.equal(E.playerContacts(restored,[]).length,0);assert.equal(restored.damage,null);
  assert.deepEqual(restored.suspension,{heave:0,roll:0,pitch:0});
  assert.deepEqual(restored.surfaceContacts,[]);assert.equal(restored.surfaceWarning,'');
  assert.equal(restored.wheelDamage.length,E.vehicle(index).trailer?6:4);
  assert.ok(restored.wheelDamage.every(x=>x===0));
  if(E.vehicle(index).trailer)assert.equal(restored.trailerState.angle,restored.a);
 }else{
  assert.ok(restored.damage.severity>0);
  const drift=Math.hypot(restored.x-pose.x,restored.y-pose.y);
  if(speed===8)assert.ok(drift<.01,'a parking bump cannot move the saved rig');
  else{
   // The heavy tractor can remain driveable after it pushes a much
   // lighter car. Resume from the end of the slide, never the initial hit.
   assert.equal(category,'C+E');assert.equal(speed,115);
   assert.ok(drift>1&&drift<5&&state.damage.motion&&target.damage.motion);
   assert.ok(Math.hypot(target.damage.motion.x,target.damage.motion.y)>drift);
   assert.ok(Math.hypot(restored.x-pose.x-state.damage.motion.x,restored.y-pose.y-state.damage.motion.y)<.001);
   assert.equal(restored.x,state.x);assert.equal(restored.y,state.y);
   assert.deepEqual(restored.trailerState.pose,{x:restored.x,y:restored.y,a:restored.a});
   assert.equal(restored.wordQuiz?.ids.length,10);
  }
 }
}
for(const [index] of E.R.vehicles.entries()){
 const g=E.fresh(index,false,'city'),exit=E.workshopExit(g);
 assert.ok(exit);Object.assign(g,exit);E.restoreTrailer(g,{});
 assert.ok(E.playerContacts(g,[]).length===0);
}
console.log('PASS workshop exit clear for all vehicle models, in-place minor damage and saved progress after severe collision');

// Congested workshop exits must wait. Clearing the obstruction completes the
// same saved first-aid handover once, without silently creating a fresh trip.
{
 const g=E.fresh(B),exit=E.workshopExit(g);
 assert.ok(exit);
 Object.assign(g,E.lane(road,1,250),{a:road.a,v:115/3.6,worldT:300,t:30,roadQuiz:null,dist:4567,fuel:18,legalPoints:17,finesPLN:1200,ownedModels:['125p'],missionCompleted:{B:[1,2]}});
 const hit={id:'blocked-workshop-test',kind:'car',model:'125p',road:road.id,dir:1,d:254.4,v:0};g.traffic=[hit];
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,hit);
 assert.ok(E.needsWorkshop(g));
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 const original={x:g.x,y:g.y,a:g.a,dist:g.dist,fuel:g.fuel,bank:g.bank,legalPoints:g.legalPoints,finesPLN:g.finesPLN,ownedModels:g.ownedModels,missionCompleted:g.missionCompleted};
 const blocks=[];
 for(const id of [E.salvageYard.exitRoad,E.salvageYard.returnRoad]){
  const r=E.roads[id];
  for(let d=1;d<r.len;d+=3)blocks.push({id:'blocked-'+id+'-'+d,kind:'bus',road:id,dir:1,d,v:0});
 }
 g.traffic=blocks;
 const before=JSON.stringify(g);
 assert.equal(E.workshopExit(g),null);
 assert.equal(JSON.stringify(g),before,'a clearance query must not mutate the live trip');
 E.tickAccident(g,5);
 assert.ok(g.accident.waitingForExit&&g.damage);
 assert.deepEqual({x:g.x,y:g.y,a:g.a,dist:g.dist,fuel:g.fuel,bank:g.bank,legalPoints:g.legalPoints,finesPLN:g.finesPLN,ownedModels:g.ownedModels,missionCompleted:g.missionCompleted},original);
 g.traffic=[];
 E.tickAccident(g,.05);
 assert.equal(g.accident,null);assert.equal(g.damage,null);
 for(const key of ['dist','fuel','bank','legalPoints','finesPLN','ownedModels','missionCompleted'])assert.deepEqual(g[key],original[key]);
 const complete=JSON.stringify(g);E.tickAccident(g,.05);assert.equal(JSON.stringify(g),complete,'completed handover is idempotent');
}
// Hitting a parked car cannot modify its shared world template or affect the
// geometry/model used by another local game instance.
{
 const parked=E.parkedCars.find(p=>p.kind==='car'),prior=JSON.stringify(parked),g=E.fresh(B);
 assert.ok(parked);
 Object.assign(g,{x:parked.x,y:parked.y,a:parked.a,v:60/3.6,worldT:400,t:40,roadQuiz:null});
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,parked);
 assert.equal(JSON.stringify(parked),prior);
 assert.ok(g.accident.wreck.parked&&g.accident.wreck.damage.severity>0);
 assert.equal(E.parkedCars.find(p=>p.id===parked.id),parked);
}
console.log('PASS blocked workshop retry, idempotent handover, full wheel repair and unmodified parking templates');

// Exercise the actual frame scheduler, including its >1 s overload branch.
// The first-aid reveal and departure timers must advance even when driving
// simulation discards a long frame. Fixed background steps cannot double it.
{
 const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
 const start=html.indexOf(' function frame(t){'),end=html.indexOf('  if(!overviewOpen&&t-fpsAt>=1000)',start);
 const makeFrame=new Function('E','g',`
  let last=1000,longestView=0,lightAt=1e9,running=false,fuelOpen=false,carry=0,
      constrained=true,pressure=2,quality=0,heavyFrames=0,overviewOpen=false,garageMode=false,
      ready=true,renderBlend=0,steerTap=null,frameMs=16,workMs=0,slowFrames=0,
      fastFrames=0,lockedMotion=true,mobileDisplay=false,cameraState=null,
      life=null,atlas=null,shifts=null,practicalExamSession=null,practicalExamMenu=false;
  const held=new Map(),brakeTaps=new Map(),document={hidden:false},nowMs=()=>0,
      clearInterpolation=()=>{},dealerEntry=()=>{},parkedMissionTick=()=>{},
      sampleBeforeStep=()=>{},status=()=>{},save=()=>{},clearHeld=()=>{},hud=()=>{},
      adaptDrive=()=>{},resize=()=>{},$=()=>({hidden:true});
  ${html.slice(start,end)}
  last=t;return {reveal:g.accident?.arrivalElapsed,phase:g.accident?.phase};
  };return frame;
 `);
 const g=E.fresh(B);Object.assign(g,E.lane(road,1,240),{a:road.a,v:10,t:10,worldT:100,roadQuiz:null});
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3);
 const run=makeFrame(E,g),first=run(3000);
 assert.equal(first.phase,'quiz');assert.equal(first.reveal,2,'two-second render stall must reveal first aid');
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 assert.equal(g.accident.phase,'departure');
 // The next 50 ms frame uses one background step and one aid clock, never two.
 run(3050);assert.ok(Math.abs(g.accident.elapsed-.05)<1e-8);
 console.log('PASS first-aid reveal after a long render frame and one clock during background steps');
}
