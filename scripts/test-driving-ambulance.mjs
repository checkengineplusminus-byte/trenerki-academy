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
