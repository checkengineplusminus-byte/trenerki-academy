import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import '../public/academy/driving-residents.js';
const E=engine({population:false}),D=globalThis.DrivingDaily,places=D.polandSites(E).places;
const p=places[143],d=D.create(E,null,true),g=E.fresh(),start=1798801200;
Object.assign(g,{x:p.x,y:p.y+7,a:-Math.PI/2,v:6,traffic:[],worldT:start});
E.registerStreetActors(d.contact,d.parking,(_,q)=>d.react(g,q),d.horn,d.solids);
let carId,paint,lo=1e6,hi=-1e6,prev,accident=false,departed=false;
const states=new Set();
for(let k=0;k<1400;k++){
 if(!accident)E.step(g,{gas:true},.025,false);
 else if(k<200)E.advanceWorld(g,.05);
 else g.worldT+=.1;
 if(g.accident)accident=true;
 if(g.accident?.phase==='quiz'&&k>55){
  for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 }
 if(accident&&!g.accident)departed=true;
 const frame=d.snapshot(g),item=frame.jobs.get(p.key);
 const car=frame.motors.find(o=>o.site==='daily-pl-144'),train=item.solids.find(o=>o.motorType==='train');
 assert.ok(car&&train,'crossing cast '+k);
 assert.equal(car.model,'polonez');
 assert.equal(car.id,carId??=car.id);
 assert.equal(car.color,paint??=car.color);
 states.add(item.job.active);
 assert.ok(Math.abs(train.x-p.x)+train.length/2<10.48);
 assert.ok(!E.npcContact(car,train));
 assert.ok(!frame.parts.some(o=>o.id!==car.id&&E.npcContact(car,o)),'prop through car at '+k);
 assert.ok(!E.playerBodies(g).some(b=>E.npcContact(car,b)),'driver through car at '+k);
 if(prev)assert.ok(Math.abs(prev.x-train.x)<.2);
 prev=train;lo=Math.min(lo,train.x);hi=Math.max(hi,train.x);
}
assert.ok(accident&&departed&&states.size===2&&hi-lo>12);
console.log('PASS 1,400 ticks including approach, contact, first aid and post-crash traffic at',p.label,carId,paint);
let samples=0;
for(const place of places){
 let previous;
 for(let j=0;j<90;j++){
  const now=1900+j*.24,job=D.polandSchedule(place,now,{rain:.6});
  const motors=D.scene(place,{...job,active:true},false,false).solids.filter(b=>b.motorType);
  if(!motors.length)break;
  assert.ok(D.hasFleet(place),'unscheduled motor '+place.n);
  for(const [i,m] of motors.entries()){
   assert.ok(!motors.slice(i+1).some(o=>E.npcContact(m,o)),'overlap '+place.n+' '+j);
   if(previous)assert.deepEqual([m.id,m.model,m.color],[previous[i].id,previous[i].model,previous[i].color]);
   samples++;
  }
  previous=motors;
 }
}
console.log('PASS regional vehicle bodies, no interpenetration, stable paint and IDs',samples);
