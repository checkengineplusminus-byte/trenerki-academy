import assert from 'node:assert/strict';
import '../public/academy/driving-residents.js';
import paint from '../public/academy/driving-paint.js';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),D=globalThis.DrivingDaily,world=D.polandSites(E);
const g=E.fresh(E.defaultVehicle,false,'city'),origin=E.locate(g.x,g.y,g.a),wet={wet:.72,rain:.6},dry={rain:0,wet:0};
assert.equal(world.places.length,300);
assert.equal(D.polandGroups.length,30);
assert.equal(new Set(world.places.map(v=>v.key)).size,300);
assert.equal(new Set(world.places.map(v=>v.event)).size,300);
const daily=D.create(E,null,true);
E.registerStreetActors(daily.contact,daily.parking,(_,p)=>daily.react(g,p),daily.horn,daily.solids);
let samples=0,vertices=0,routes=0,casts=0,shapes=0,encounters=0;
const fleet=new Map();
globalThis.drivingPaint=paint;
for(const shop of paint.shops(E)){
 for(const p of D.placesNear(E,shop.x,shop.y,50)){
  const narrow=p.kind==='walk';
  assert(!E.npcContact({...p,length:narrow?10:8.2,width:narrow?2.32:5.12},shop.clearance),
   'blocked driveway '+shop.id+' by '+p.key);
 }
}
const booth=paint.shops(E).find(s=>s.road===19302);
assert(booth,'functional booth on the original street');
const validate=(p,job)=>{
 const hi=D.scene(p,job,true,true),lo=D.scene(p,job,false,false);
 assert.deepEqual(hi.solids,lo.solids,'bodies #'+p.n);assert.deepEqual(hi.people,lo.people);
 for(const person of hi.people)assert([person.x,person.y,person.a,person.z||0,...person.left||[],...person.right||[]].every(Number.isFinite));
 assert.equal(new Set(hi.solids.map(o=>o.id)).size,hi.solids.length,'ID '+p.n);
 for(const b of hi.solids)assert(b.width>0&&b.length>0&&b.height>0&&[b.x,b.y,b.a].every(Number.isFinite),'solid '+p.n);
 for(const b of hi.solids){
  if(!b.motorType||b.motorType==='train')continue;
  const mesh=E.classicProfile(b.model);
  assert(mesh,'missing road mesh in scene '+p.n+' for '+b.motorType);
  const choice=[b.model,b.color,b.length,b.width,b.height];
  assert.deepEqual(choice.slice(2),[mesh.length,mesh.width,mesh.height]);
  assert.equal(E.actorLength(b),b.length);assert.equal(E.actorWidth(b),b.width);
  if(fleet.has(b.id))assert.deepEqual(choice,fleet.get(b.id),'identity changed at '+b.id);
  fleet.set(b.id,choice);
  assert(!hi.solids.some(o=>o!==b&&E.npcContact(b,o)),'motor overlap at '+b.id);
 }
 if(p.n===160){
  const car=hi.solids.find(b=>b.motorType==='car');
  assert(car&&car.length>4&&E.npcContact(car,booth.apron));
  assert(!E.npcContact(car,booth.building));
  assert(!hi.solids.some(b=>b.id.includes('-venue')),'a second garage overlaps the paint shop');
  assert(Math.hypot(car.x-booth.x,car.y-booth.y)>4,'clear target bay');
 }
 for(const f of hi.faces){
  assert.match(f.color,/^#[0-9a-f]{6}$/i,'color '+p.n);
  assert(f.points.length>=3&&Number.isFinite(f.k));
  for(const v of f.points){assert(v.every(Number.isFinite),'vertex '+p.n);vertices++;}
 }
 samples++;return hi;
};
const repeated=[];
for(const p of world.places){
 assert(world.near(p.x,p.y,1).includes(p));
 const {n}=p;
 if(n>=291||n>=251&&n<=260)assert(E.winterAt(p.x,p.y,dry).snow>.9);
 if(n>=231&&n<=240)assert(p.y<5000);
 const r=E.roads[p.road],at=E.lane(r,1,Math.max(1,p.d-13));
 // Keep the usable forecourt and the entire static backdrop clear of cycle paths.
 const plot={x:p.x-Math.sin(p.a)*1.65,y:p.y+Math.cos(p.a)*1.65,a:p.a,length:10.6,width:7.7};
 for(const seg of E.cycleSegmentsNear(p.x,p.y,17)){
  const path={x:(seg.A.x+seg.B.x)/2,y:(seg.A.y+seg.B.y)/2,a:Math.atan2(seg.dy,seg.dx),length:seg.len+1,width:3.6};
  assert(!E.npcContact(plot,path),'cycle lane '+n);
 }
 const uid=p.key;
 const states=new Set();let start;
 for(let t=1000;t<1170;t++){
  const job=D.polandSchedule(p,t,wet);
  if(job.active&&!start&&job.u<.05)start=t;
  states.add(job.active);
  assert.deepEqual(D.polandSchedule(p,t,wet),job);
  if(job.storm)assert(!D.polandSchedule(p,t,dry).active);
 }
 assert.equal(states.size,2,'random window '+n);
 const job=D.polandSchedule(p,start,wet),frames=new Set();
 const base=validate(p,{...job,active:false});
 assert(base.faces.length,'place '+n);
 for(const u of [.08,.23,.39,.63,.81]){
  const hi=validate(p,{...job,u});
  frames.add(JSON.stringify([hi.faces,hi.people]));
  casts+=hi.people.length;shapes+=hi.solids.length;
 }
 if(frames.size<2)repeated.push(n);
 if(!process.env.QUICK_POLAND){
  const route=E.gpsPlan(origin,p.target,g.index);
  assert(route&&route.legs.at(-1).road===p.road,'route '+n);routes++;
  Object.assign(g,at,{a:r.a,worldT:start+1.5,roadQuiz:null,v:0,traffic:[]});
  const frame=daily.snapshot(g,wet),item=frame.list.find(o=>o.place.key===uid);
  assert(item,'simulation '+n);
  if(item.job.active)encounters++;
  assert(daily.artwork(item,true).length>0,'mesh '+n);
  for(const b of item.solids)assert(frame.parts.includes(b),'physics '+n);
 }
}
console.log({samples,vertices,casts,shapes,routes,encounters,repeated,roadModels:fleet.size});
assert.deepEqual(repeated,[]);
if(!process.env.QUICK_POLAND)assert.equal(encounters,300);
// Drive up in the lane nearest the event. Warnings have to track actual
// bodies and the vehicle heading. The horn also moves the waiting car.
if(!process.env.QUICK_POLAND){
 for(const n of [9,129,228,253,260,286,291,292]){
  const p=world.places[n-1],r=E.roads[p.road],dir=p.lateral>0?1:-1,d=dir===1?p.d:r.len-p.d;
  let t=5000+n*150;
  for(let i=0;i<1000;i++,t+=.1)if(D.polandSchedule(p,t,wet).u<.01)break;
  Object.assign(g,E.lane(r,dir,Math.max(.3,d-12)),{a:E.direct(r,dir).a,worldT:t,v:0,traffic:[]});
  let warning='',motor,fx=new Set();
  for(let i=0;i<240;i++){
   g.worldT=t+i*.1;
   const item=daily.snapshot(g,wet).list.find(o=>o.place.key===p.key);
   warning||=daily.roadNotice(g);
   for(const k of daily.sounds(g))fx.add(k.name);
   if(n===129&&i===6){motor=item.solids.find(b=>b.id.endsWith('-motor'));daily.horn(g);}
   if(n===129&&i===36){
    const b=item.solids.find(o=>o.id.endsWith('-motor'));
    assert(Math.hypot(b.x-motor.x,b.y-motor.y)>3);
   }
  }
  if([228,253,260,286,292].includes(n))assert(warning,'hazard '+n);
  if(n===9||n===291||n===292)assert(fx.has(n===9?'bark':n===291?'graze':'grit'),'sound '+n);
 }
 console.log('PASS road notices, spatial sound triggers and response to horn');
}
