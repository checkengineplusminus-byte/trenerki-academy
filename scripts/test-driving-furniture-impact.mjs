// Exercise the same street-prop callbacks as the driving simulation.
// Run with node scripts/test-driving-furniture-impact.mjs.
import assert from 'node:assert/strict';
import '../public/academy/driving-residents.js';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),D=globalThis.DriveHabitat;
const g=E.fresh(E.defaultVehicle,false,'city'),S=D.create(E),examples=new Map();
for(const p of [g,...E.workZones.slice(0,5),...E.urbanSites.slice(0,160)]){
 for(const o of D.placeSet(E,p.x,p.y,107))if(!o.plant&&!examples.has(o.type))examples.set(o.type,o);
 if(examples.size===100)break;
}
let impacts=0,snapshots=0,repeats=0,blocked=0;
function frame(o){return S.frame(g,o.x,o.y,g.worldT,{rain:.08,wet:.1},[])}
function testImpact(type,a,v){
 const o=examples.get(type),id=o.id+(type===70?':1':'');
 const nx=Math.cos(a),ny=Math.sin(a);
 Object.assign(g,{x:o.x-5*nx,y:o.y-5*ny,a,v,habitatHits:{}});
 const body=frame(o).parts.find(b=>b.fixtureId===id);
 assert(body?.onStrike&&body.massKg>0&&body.material,'missing material or collision hook '+type);
 const r=body.onStrike(body,g,v,{normal:v,nx,ny,b:{lever:.1}});
 const z=g.habitatHits[id];
 assert(z,'missing collision state '+id);impacts++;
 if(body.movable){
  assert(r.absorbedJ>0||r.pinned);
  assert(z.dx*nx+z.dy*ny>0,'prop moved into the car');
  if(z.stop===0&&body.massKg>=24)assert(r.pinned);
  if(z.stop!==8)blocked++;
 }else{
  assert.equal(z.dx,0);assert.equal(z.dy,0);
  if([22,28,41,43].includes(type)&&v>=10)assert(r?.released&&r.broken&&r.absorbedJ>0);
  if([2,3,44].includes(type))assert(!r?.released);
 }
 for(const dt of [.13,.48,1.5,8]){
  g.worldT=z.t+dt;
  const mesh=()=>D.geometry(frame(o).decor.find(b=>b.place.id===id),true);
  const faces=mesh();let min=Infinity;
  for(const face of faces)for(const p of face.points){assert(p.every(Number.isFinite));min=Math.min(min,p[2]);}
  if(dt>=1.5&&body.movable)assert(min<.05,'floating prop after wall impact '+id);
  const loaded=D.restoreHits(JSON.parse(JSON.stringify(g.habitatHits)));
  assert.deepEqual(loaded,g.habitatHits);
  g.habitatHits=loaded;assert.deepEqual(mesh(),faces,'checkpoint changed mesh '+id);
  snapshots++;
 }
 const second=frame(o).parts.find(b=>b.fixtureId===id);
 if(second?.movable){
  second.onStrike(second,g,v,{normal:v,nx:-nx,ny:-ny,b:{lever:-.13}});
  const state=g.habitatHits[id];assert.equal(state.t,g.worldT);
  if(z.spill)assert.deepEqual(state.spill,z.spill,'landed litter moved again');
  assert.deepEqual(D.restoreHits(JSON.parse(JSON.stringify(g.habitatHits))),g.habitatHits);
  repeats++;
 }
}
for(const n of [1,2,3,4,5,6,11,12,22,23,25,26,28,29,37,41,43,44,51,61,64,66,70,75,84,86,91,92,96]){
 for(const a of [0,Math.PI,Math.PI*.5])for(const v of [2,14])testImpact(n,a,v);
}
assert(blocked&&repeats);
assert.deepEqual(D.restoreHits({'plot-0':{type:91,dx:NaN},bad:null}),{});
console.log('PASS furniture', {impacts,repeats,blocked,snapshots});
// Leave the prop at its real address. Exclude unrelated props to isolate
// the first and repeated contacts with a single object on the map.
for(const n of [4,6,22,28,41,43,84,91,96]){
 const o=examples.get(n),a=o.a+Math.PI/2,nx=Math.cos(a),ny=Math.sin(a);
 const car=E.fresh(E.defaultVehicle,false,'city');
 Object.assign(car,{x:o.x-3.8*nx,y:o.y-3.8*ny,a,v:8,worldT:2026,roadQuiz:null,turnHelp:false,traffic:[]});
 const props=()=>S.frame(car,o.x,o.y,car.worldT,{},[]).parts.filter(b=>b.fixtureId===o.id);
 E.registerStreetActors(null,null,null,null,props);
 for(let i=0;i<60;i++)E.step(car,{gas:true},.025,true);
 assert(car.habitatHits?.[o.id],'missed contact '+n);
 assert(!car.accident&&car.v>0&&(car.x-o.x)*nx+(car.y-o.y)*ny>1,'car stuck in '+n);
}
console.log('PASS driving through bins, breakaway supports, mailbox, wooden panel, trolley and cones');
