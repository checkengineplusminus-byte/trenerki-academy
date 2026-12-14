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
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,hit);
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
  if(E.vehicle(index).trailer)assert.equal(restored.trailerState.angle,restored.a);
 }else{
  assert.ok(restored.damage.severity>0);
  assert.ok(Math.hypot(restored.x-pose.x,restored.y-pose.y)<.01);
 }
}
for(const [index] of E.R.vehicles.entries()){
 const g=E.fresh(index,false,'city'),exit=E.workshopExit(g);
 assert.ok(exit);Object.assign(g,exit);E.restoreTrailer(g,{});
 assert.ok(E.playerContacts(g,[]).length===0);
}
console.log('PASS workshop exit clear for all vehicle models, in-place minor damage and saved progress after severe collision');
