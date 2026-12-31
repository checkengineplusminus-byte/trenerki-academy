// Run with node scripts/test-driving-crowd-continuity.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/academy/driving-residents.js';
process.env.TZ='Europe/Warsaw'; // The shop schedule uses the local hour.
const engine=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(engine+';return worldEngine({population:false})')();
const D=globalThis.DrivingDaily,life=D.create(E);
const g=E.fresh(E.defaultVehicle,false,'city'),weather={rain:0};
Object.assign(g,{x:64700,y:19100,v:0,worldT:Date.parse('2026-07-14T14:00Z')/1000});
E.registerStreetActors(life.contact,life.parking,life.react,life.horn,life.solids);
const before=life.snapshot(g,weather),block=before.jobs.get('r737-0--1-yard');
assert(block?.cars.length&&block.people.length,'expected a person beside the scheduled car');
const [person]=block.people,[car]=block.cars;
const at=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
// Suppressing a damaged vehicle used to delete the entire scene. Keep the
// same resident both for drawing and for the physics/contact query.
g.accident={wreck:car};
let last=person;
for(let i=0;i<190;i++){
 const frame=life.snapshot(g,weather);
 assert(!frame.cars.some(c=>c.id===car.id));
 const shown=frame.list.flatMap(item=>item.people).filter(p=>p.id===person.id);
 const found=life.contact(g,30).filter(p=>p.id===person.id);
 assert.equal(shown.length,1);assert.equal(found.length,1);
 assert.equal(shown[0],found[0]);
 assert.equal(shown[0].residentId,person.residentId);
 assert(at(last,shown[0])<.16,'witness jumped when the daily schedule changed');
 last=shown[0];g.worldT+=.1;
}
g.accident=null;
g.removedParked=[car.id];
for(let i=0;i<12;i++){
 const p=life.snapshot(g,weather).positions.get(person.id);
 assert(p&&p.residentId===person.residentId&&at(last,p)<.17,'witness disappeared or jumped after rescue');
 last=p;g.worldT+=.1;
}
// Medical staff now own this person's pose, no hidden duplicate may be
// left in the collision grid by the daily system.
g.accident={victim:last};
assert(!life.snapshot(g,weather).positions.has(person.id));
g.medicalRemoved=[{id:person.id,until:g.worldT+120}];g.accident=null;
assert(!life.contact(g,30).some(p=>p.id===person.id));
console.log('PASS wreck, shift change, departure and medical handoff share a single resident');

// The pedestrian's timetable continues while they help. Check the helper
// approaching, moving out of the way and returning to a moving destination.
const response=D.create({...E,roadsNear:()=>[]});
g.accident={victim:{id:'injured',x:g.x+10,y:g.y+4}};
response.snapshot(g,weather);
const input={x:g.x+2,y:g.y+4,a:0,v:1.1,walking:true};
let id,progress=0;
for(let i=0;i<200;i++){
 if(i===60)response.observe(g,[{n:{medical:true},p:{x:g.x+11,y:g.y+4}}]);
 if(i===97)g.accident=null;
 response.snapshot(g,weather);
 if(!id){
  for(let j=0;j<25;j++){
   const p=response.react(g,{...input,id:'helper'+j});
   if(p.reaction==='help'){id=p.id;last=p;break;}
  }
 }else{
  const p=response.react(g,{...input,id,x:input.x+.045*i});
  progress=Math.max(progress,p.x-input.x);
  assert(at(last,p)<.16,'ambulance or end of incident teleported a pedestrian');
  last=p;
 }
 g.worldT+=.1;
}
assert(id&&progress>4&&!last.witness&&Math.abs(last.x-input.x-.045*199)<.01);
console.log('PASS bystander approaches victim, yields to ambulance and rejoins moving route without a jump');
