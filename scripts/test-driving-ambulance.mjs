// A patient cannot be taken from the scene before the gurney enters the ambulance.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const E=require('../public/academy/driving-world-engine.js')({population:false});
const T=E.ambulanceTiming;
const rd=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway);
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const actors=['pedestrian','cyclist','motorcyclist'];
function scene(kind,speed,side){
 const g=E.fresh(E.defaultVehicle,false,'city');
 Object.assign(g,E.lane(rd,1,rd.len*.55),{a:rd.a,v:speed,worldT:100,t:20,roadQuiz:null,traffic:[]});
 E.restoreTrailer(g,{});
 const p=E.orientedPoint(g.x,g.y,g.a,Math.sign(speed)*(E.playerLength(g)/2+.23),side*.18);
 const victim={...p,kind,id:'qa-patient',a:rd.a+1.48,v:1.15,walking:true,outfit:4,residentId:'resident-2',color:'#ff7527'};
 assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,null,victim));
 return g;
}
function quiz(g){
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 assert.equal(g.accident.phase,'departure');
}
function restore(g){
 const state=JSON.parse(JSON.stringify(g)),next=E.fresh(g.index);
 Object.assign(next,state);E.restoreAccidentQuiz(next);
 const prior=E.medicalRescue(g),after=E.medicalRescue(next);
 for(const key of ['bed','doors','crew','visible','p','plan'])assert.deepEqual(after[key],prior[key],key+' changes on restore');
 return next;
}
for(const kind of actors)for(const speed of [-5,3,10,16])for(const side of [-1,1]){
 let g=scene(kind,speed,side);
 E.tickAccident(g,.8);
 const initial=E.medicalRescue(g);
 assert.ok(initial.siren>0&&initial.visible);
 assert.ok(E.fallenRiders(g).length);
 E.tickAccident(g,T.park-.8);
 const stop=E.medicalRescue(g);
 assert.equal(stop.siren,0);assert.equal(stop.n.v,0);
 assert.ok(Math.hypot(stop.p.x-initial.p.x,stop.p.y-initial.p.y)>1);
 assert.ok(Math.hypot(stop.tail.x-stop.patient.x,stop.tail.y-stop.patient.y)<7);
 assert.ok(!E.playerContact(g,stop.p,stop.p.a,E.actorLength(stop.n),E.actorWidth(stop.n)));
 E.tickAccident(g,T.ready-T.park+.1);
 assert.equal(E.medicalRescue(g).crew.length,2);assert.equal(E.medicalRescue(g).doors,1);
 E.tickAccident(g,180);g=restore(g);
 assert.equal(E.accidentQuestion(g).number,1);assert.ok(E.medicalCasualty(g));quiz(g);
 E.tickAccident(g,2);g=restore(g);
 const carry=E.medicalRescue(g);
 for(const medic of carry.crew)assert.ok(E.playerBodies(g).every(b=>E.pedestrianClearance(medic,b)>.34));
 assert.ok(carry.showBed&&carry.patient.z>.6);
 assert.equal(carry.patient.id,'qa-patient');assert.ok(!g.accident.victim.collected);
 assert.equal(carry.crew.length,2);
 E.tickAccident(g,T.atDoor-2);
 const door=E.medicalRescue(g);
 assert.equal(door.doors,1);
 assert.ok(Math.hypot(door.tail.x-door.bed.x,door.tail.y-door.bed.y)<1.3);
 E.tickAccident(g,T.loaded-T.atDoor-.01);
 assert.ok(E.medicalCasualty(g));assert.equal(E.medicalRescue(g).n.v,0);
 const loading=E.medicalRescue(g);
 assert.ok((loading.patient.x-loading.tail.x)*Math.cos(loading.p.a)+(loading.patient.y-loading.tail.y)*Math.sin(loading.p.a)>1);
 E.tickAccident(g,.02);assert.ok(g.accident.victim.collected);
 assert.equal(E.medicalCasualty(g),null);assert.ok(E.casualtyUnavailable(g,'qa-patient'));
 g=restore(g);E.tickAccident(g,T.leave-T.loaded+.5);
 const exit=E.medicalRescue(g);assert.equal(exit.doors,0);assert.equal(exit.crew.length,0);assert.ok(exit.siren>0);
 assert.ok(E.accidentVehicles(g).every(({n})=>n.service===1&&!n.towed));
 E.tickAccident(g,T.end-T.leave);assert.equal(g.accident,null);assert.ok(E.casualtyUnavailable(g,'qa-patient'));
}
const early=scene('pedestrian',10,1);quiz(early);E.tickAccident(early,2);
assert.ok(E.medicalCasualty(early));assert.equal(early.accident.elapsed,0);
assert.equal(E.medicalRescue(early).n.service,1);
assert.ok(html.includes('medicalMesh(transport,medFaces')&&html.includes('E.ambulanceTiming.ready:1.45'));
console.log('PASS 24 ambulance approaches, patient and crew, three save phases, stretcher transfer, departure, no timeout while reading, early answer');

// The empty cot must exit through the open rear doors, reach the patient's
// side and lower before the patient is lifted clear of the road.
{
 let g=scene('pedestrian',12,1);
 E.tickAccident(g,T.park+.43);
 const inside=E.medicalRescue(g);
 const along=({tail,bed})=>(bed.x-tail.x)*Math.cos(tail.a)+(bed.y-tail.y)*Math.sin(tail.a);
 assert.ok(inside.showBed&&along(inside)>1&&inside.wheels===0);
 E.tickAccident(g,1.1);g=restore(g);
 const out=E.medicalRescue(g);assert.ok(along(out)<-1&&out.wheels===1&&out.doors===1);
 E.tickAccident(g,T.ready);const ready=E.medicalRescue(g);
 const offset=r=>Math.hypot(r.bed.x-r.patient.x,r.bed.y-r.patient.y);
 assert.ok(ready.patient.z===0&&offset(ready)>.65&&ready.bed.z<.3&&ready.crew.every(p=>p.crouch>.95));
 quiz(g);E.tickAccident(g,.34);g=restore(g);
 const raised=E.medicalRescue(g);
 assert.ok(raised.patient.z>raised.bed.z&&offset(raised)<offset(ready)&&offset(raised)>.1);
 E.tickAccident(g,.62);
 const secured=E.medicalRescue(g);
 assert.ok(offset(secured)<.01&&secured.strapped===1&&secured.patient.z===secured.bed.z);
}
function footprint(n,p){return {...p,length:E.actorLength(n),width:E.actorWidth(n)};}
function blockedAt(g,p,d){
 const pose={...E.orientedPoint(p.x,p.y,p.a,d,0),a:p.a};
 const car={kind:'car',id:'qa-boxed',dir:1,road:rd.id,d:12,v:0,crashed:true,crashAt:g.worldT,contactPose:pose};
 g.traffic.push(car);return footprint(car,pose);
}
function clear(g,b){
 const r=E.medicalRescue(g);
 if(!r?.visible)return;
 assert.ok(!r.plan.offScene&& !E.playerContact(g,r.p,r.p.a,E.actorLength(r.n),E.actorWidth(r.n)));
 assert.ok(!E.npcContact(footprint(r.n,r.p),b),'ambulance entered another vehicle');
}
// A blocker inserted *after* path selection invalidates the departure.
// Repeat with long ticks so a vehicle cannot be skipped between samples.
for(const dt of [.05,.25,1.05]){
 let g=scene('pedestrian',10,1);
 E.tickAccident(g,T.ready);const p=E.medicalRescue(g).plan;
 assert.ok(p.exit>12);
 const barrier=blockedAt(g,p,8);
 quiz(g);
 for(let i=0;i<240&&g.accident;i++){E.tickAccident(g,dt);clear(g,barrier);}
 assert.equal(g.accident,null,'blocked departure must release the player');
}
// A live driver approaching the occupied lane must brake and yield while
// the rear doors are open, including idle traffic during quiz reading.
{
 const g=scene('pedestrian',10,1),p=E.medicalRescue(g).plan;
 const ahead=E.orientedPoint(p.x,p.y,p.a,27,0),pos=E.projection(rd,ahead.x,ahead.y);
 const dir=-p.dir;
 const car={id:'qa-yield',kind:'car',road:rd.id,dir,d:dir===1?pos.u:rd.len-pos.u,lateral:pos.side*dir,v:11,wait:0,signal:0};
 g.traffic.push(car);let slowed=false;
 for(let i=0;i<55;i++){
  E.advanceWorld(g,.16);
  const b=footprint(car,{...E.npcPoint(car),a:E.npcHeading(car)});
  clear(g,b);if(car.braking&&car.v<8)slowed=true;
 }
 assert.ok(slowed&&!car.crashed&&car.v<.7,'oncoming driver must brake before reaching the crew');
 assert.equal(E.medicalRescue(g).doors,1);
}
console.log('PASS empty stretcher extraction, side transfer, restrained pickup, live yielding and blocked ambulance departures');
