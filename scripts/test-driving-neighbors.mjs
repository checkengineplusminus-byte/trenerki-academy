// Household identities, local weekly timetables and real parking-equipment
// handoffs. Use generated city data without writing any account state.
import assert from 'node:assert/strict';
import Residents from '../public/academy/driving-residents.js';
import worldEngine from '../public/academy/driving-world-engine.js';
import '../public/academy/driving-life-ui.js';
const {createAssistance,createNeighbors}=globalThis.TrenerkiDrivingLife;
const E=worldEngine({population:false}),world=E.worldRegistry(),catalog=Residents.create(world),roster=Residents.streetRoster(catalog);
const g=E.fresh(),neighbors=createNeighbors(structuredClone(roster),Residents.activity);
const weekday=new Date(2026,11,15,9,20).getTime()/1000;
let seen=0;
for(const cell of roster.cells.values()){
 assert.ok(cell.every(a=>a.length<=6));
 for(const r of cell.flat()){
  const worker=catalog.get(r.id);
  assert.equal(worker.display_name,r.name);
  for(const [day,hour] of [[0,8],[1,6],[2,13],[3,17],[5,11],[6,18]]){
   const place=catalog.atTime(r.id,day*86400+hour*3600);
   assert.equal(Residents.activity(r.schedule,r.student,day,hour*3600),place.activity);
  }
  seen++;
 }
}
assert.ok(seen<catalog.residents.length/2);
for(let n=0;n<64;n++){
 g.worldT=weekday+n;
 const people=E.walkersNear(g,150);
 neighbors.update(g,people);
 const cast=neighbors.decorate(people);
 assert.ok(cast.some(p=>p.residentId),'some residents must be within walking distance of the start');
 assert.deepEqual(cast.map(p=>[p.id,p.x,p.y,p.v]),people.map(p=>[p.id,p.x,p.y,p.v]));
 const residents=cast.map(p=>p.residentId).filter(Boolean);
 assert.equal(new Set(residents).size,residents.length);
 assert.deepEqual(neighbors.decorate(people.slice().reverse()).reverse().map(p=>p.residentId),cast.map(p=>p.residentId),'mirrors keep identities');
 for(const p of cast.filter(p=>p.residentId)){
  const r=catalog.get(p.residentId);assert.equal(p.sex,r.sex);
  assert.equal(p.outfitId,r.id);
 }
}
const p=neighbors.decorate(E.walkersNear(g,130)).find(p=>p.residentId);
g.playerAvatar={outside:true,x:p.x,y:p.y+.3};
assert.ok(neighbors.closest(g,{walkersNear:()=>[p]}));
assert.equal(neighbors.closest(g,{walkersNear:()=>[p],propertySegmentClear:()=>false}),null);
assert.equal(neighbors.closest({...g,pursuit:{}},E),null);
neighbors.reset();assert.equal(neighbors.closest(g,E),null);
console.log('PASS 64 clock samples, '+seen+' bounded roster slots, identities, weekly routines, interaction occlusion and mirror consistency');

const tools=new Set();
for(const car of E.parkedCars){
 if(!Number.isInteger(car.site))continue;
 const a=createAssistance(E),g=E.fresh();
 const body=E.orientedPoint(car.x,car.y,car.a,13,0);
 Object.assign(g,{...body,a:car.a,worldT:weekday,v:0,bank:26,career:{balance:195}});
 const avatar={outside:true,...E.orientedPoint(car.x,car.y,car.a,0,E.actorWidth(car)/2+.75)};
 g.playerAvatar=avatar;
 const ask=a.scan(g,0,true);
 if(ask?.id!==car.id||!ask.equipment?.close||tools.has(ask.equipment.item))continue;
 const pick=E.orientedPoint(g.x,g.y,g.a,0,E.vehicle(g.index).width/2+.8);
 if(E.propertySegmentClear(pick,g,null,.1,false)===false)continue;
 const wallet=JSON.stringify(g.career);
 assert.equal(a.assist(g,ask),null,'one click cannot finish the encounter');
 assert.ok(a.service(g,ask,'accept'));
 const task=a.scan(g,0,true);
 assert.equal(task.equipment.stage,'fetch');
 assert.equal(a.service(g,task,task.equipment.item),null,'equipment is in the car');
 Object.assign(avatar,pick);
 const atCar=a.scan(g,0,true);
 assert.ok(atCar.equipment.close);
 assert.equal(a.service(g,{...atCar,id:'missing'},atCar.equipment.item),null);
 assert.ok(a.service(g,atCar,a.items.find(t=>t!==atCar.equipment.item)));
 assert.equal(g.streetAid.stage,'fetch','wrong equipment does not advance the task');
 assert.ok(a.service(g,atCar,atCar.equipment.item));
 assert.equal(g.streetAid.stage,'return');
 const checkpoint=JSON.parse(JSON.stringify({streetAid:g.streetAid}));
 assert.ok(JSON.stringify(checkpoint).length<180);
 delete g.streetAid;a.restore(g,checkpoint);
 assert.equal(g.streetAid.stage,'return','retain equipment after reloading');
 assert.equal(a.service(g,a.scan(g,0,true),'deliver'),null,'must carry equipment back on foot');
 Object.assign(avatar,{x:g.streetAid.x,y:g.streetAid.y});
 const ready=a.scan(g,0,true);
 assert.equal(a.service(g,ready,'deliver'),ready.call[3]);
 assert.equal(a.service(g,ready,'deliver'),null,'settle exactly once');
 assert.equal(g.bank,26);assert.equal(JSON.stringify(g.career),wallet);
 a.restore(g,{streetAid:{...checkpoint.streetAid,x:NaN}});
 assert.equal(g.streetAid,undefined);
 tools.add(ready.equipment.item);if(tools.size===3)break;
}
assert.equal(tools.size,3);console.log('PASS all three equipment encounters, range, stale confirmations, restoration, one completion per day and wallet isolation');
