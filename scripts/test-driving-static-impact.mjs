import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false});
const car=E.R.vehicles.findIndex(v=>v.model==='125p');
const road=E.roads.find(r=>!r.urban&&!r.oneway&&!r.station&&!r.feature.closed&&r.len>1600&&r.width>8);
const p=E.lane(road,1,350),yaw=road.a;
function state(kmh,index=car){
 const g=E.fresh(index,false,'city');
 Object.assign(g,{...p,a:yaw,v:kmh/3.6,t:10,worldT:50,roadQuiz:null,turnHelp:false,emergencyNext:1e10,traffic:[]});
 E.restoreTrailer(g,{});
 return g;
}
const point=(g,f,l=0)=>E.orientedPoint(g.x,g.y,g.a,f,l);
function pole(kmh,offset=0,id='lamp-test',dt=.025,index=car){
 const g=state(kmh,index),v=E.vehicle(index);
 const b={...point(g,Math.sign(kmh)*(v.length/2+.12),offset),id,a:g.a,width:.19,length:.19,height:7};
 E.registerStreetActors(null,null,null,null,()=>[b]);
 E.step(g,{},dt,false);
 return {g,b};
}
function crash(g,b,name){
 assert.equal(g.accident?.contact?.object,name);
 assert.equal(g.accident.contact.static,true);
 assert.equal(g.accident.wreck,undefined);
 assert.ok(g.accident.impact.energyKJ>0&&g.damage.severity>.63);
 assert.ok(E.impactEffects(g,g.worldT+.3).debris.length>0);
 assert.equal(g.v,0);
 assert.ok(g.damage.motion&&Math.hypot(g.damage.motion.x,g.damage.motion.y)>.1);
 assert.deepEqual(E.cleanDamage(g.damage),g.damage);
 for(let i=0;i<=12;i++){
  const at=E.impactPose(g,g.damage,g.worldT+i*g.damage.motion.seconds/12);
  assert.ok(!E.playerBodies(at).some(own=>E.npcContact(own,b)),'rebound entered the obstacle');
 }
 assert.equal(g.x,g.accident.x);
 assert.equal(g.y,g.accident.y);
 assert.ok(E.accidentQuestion(g));
}
for(const dt of [.025,.05]){
 const {g,b}=pole(85,0,'lamp-test',dt);
 crash(g,b,'latarnia');
 assert.ok(Math.abs(g.damage.motion.a)<.001);
 assert.ok(g.damage.motion.x*Math.cos(yaw)+g.damage.motion.y*Math.sin(yaw)<-.1);
 const left=pole(85,-.65,'trunk-test',dt),right=pole(85,.65,'sign-test',dt);
 crash(left.g,left.b,'drzewo');
 crash(right.g,right.b,'znak drogowy');
 assert.ok(left.g.damage.motion.a*right.g.damage.motion.a<0,'opposite corners spin in opposite directions');
}
E.registerStreetActors(null);
// The standalone physics also contains real world lamps without any scenery plugin.
{
 const g=state(90),spawn=E.fresh(car,false,'city');
 const b=E.streetSolids(spawn,250).find(b=>b.id.startsWith('lamp-'));
 assert.ok(b);
 Object.assign(g,{x:b.x-E.vehicle(car).length/2-.19,y:b.y,a:0});
 E.step(g,{},.025,false);
 crash(g,b,'latarnia');
}
{
 const h=E.homeAccesses[0],b=h.building;
 const wall=b.frontFace===0?{x:b.x+b.w/2,y:b.y}:b.frontFace===1?{x:b.x+b.w,y:b.y+b.h/2}:b.frontFace===2?{x:b.x+b.w/2,y:b.y+b.h}:{x:b.x,y:b.y+b.h/2};
 const g=state(80),a=Math.atan2(wall.y-h.target.y,wall.x-h.target.x);
 Object.assign(g,E.orientedPoint(wall.x,wall.y,a,-E.vehicle(car).length/2-.25),{a});
 E.step(g,{},.025,false);
 crash(g,{x:b.x+b.w/2,y:b.y+b.h/2,length:b.w,width:b.h,a:0},'ściana budynku');
 assert.ok(g.accident.contact.wall);
}
console.log('PASS real lamp and building, poles, directional damage, saved rebound, clearance and fragments');
for(const kmh of [9.99,-9.99]){
 const {g}=pole(kmh);
 assert.ok(!g.accident&&!g.wordQuiz&&!E.accidentQuestion(g));
 assert.equal(g.v,0);
 assert.ok(g.damage.normalKmh<10&&g.damage.severity>0);
 const last=g.damage.at;
 for(let i=0;i<30;i++)E.step(g,kmh>0?{gas:true}:{reverse:true},.025,false);
 assert.ok(!g.accident&&g.damage.at===last,'no repeating damage when holding throttle against a pole');
 for(let i=0;i<30;i++)E.step(g,kmh>0?{reverse:true}:{gas:true},.025,false);
 assert.ok(g.v*kmh<0,'free to back away from the obstacle');
}
assert.ok(E.accidentQuestion(pole(10.5).g));
E.registerStreetActors(null);
for(const kmh of [9.95,-9.95]){
 const g=state(kmh),v=E.vehicle(car),other={...point(g,Math.sign(kmh)*(v.length+.005)),a:g.a};
 E.restoreParkedDamage(g,{streetParked:[{id:'street-1',sourceId:'garage-1',trainingIndex:car,...other}]});
 E.step(g,{},.025,true,true);
 assert.ok(!g.accident&&!g.wordQuiz&&!E.accidentQuestion(g));
 assert.ok(g.damage&&g.streetParked[0].damage);
 assert.equal(g.v,0);
}
{
 const g=state(8),v=E.vehicle(g.index),aid=[5,6,7];
 g.aidPrevious=aid.slice();
 const person={...point(g,v.length/2+.28),id:'qa-patient',a:g.a,daily:1,v:0};
 E.registerStreetActors(()=>[person]);
 E.step(g,{},.05,true,true);
 assert.ok(g.accident?.victim&&g.accident.noQuiz);
 assert.equal(g.accident.phase,'departure');
 assert.deepEqual(g.aidPrevious,aid);
 assert.equal(E.accidentQuestion(g),null);
 const saved=JSON.parse(JSON.stringify(g));
 E.restoreAccidentQuiz(saved);
 E.tickAccident(saved,E.ambulanceTiming.ready+E.ambulanceTiming.end+.1);
 assert.ok(!saved.accident&&!saved.wordQuiz);
 assert.ok(E.casualtyUnavailable(saved,person.id));
}
console.log('PASS parking taps in both directions, quiz threshold and uninterrupted low-speed rescue');
// A shallow side swipe can happen with a high road speed and a small
// closing speed. The car should keep moving along the wall, with scuffs.
{
 const g=state(48),v=E.vehicle(car),angle=.12;
 const span=v.width*.5*Math.cos(angle)+v.length*.5*Math.sin(angle);
 const b={...point(g,0,span+.11),id:'fence-test',length:40,width:.2,a:yaw};
 g.a+=angle;
 E.registerStreetActors(null,null,null,null,()=>[b]);
 for(let i=0;i<8;i++){
  E.step(g,{},.05,false);
  assert.ok(!g.accident&&!E.npcContact(E.playerBodies(g)[0],b));
 }
 assert.ok(g.v>5&&g.damage.scuffs.length&&g.scrape.kind==='scrape');
 assert.ok(Math.hypot(g.x-p.x,g.y-p.y)>2,'glancing strike must not glue the car to the wall');
}
// A pole on the reverse path must damage the trailer, not the cab.
{
 const be=E.R.vehicles.findIndex(v=>v.cat==='B+E');
 const g=state(-12,be),tail=E.playerBodies(g)[1];
 const b={...point(tail,-tail.length/2-.12),id:'lamp-tail',length:.19,width:.19,a:tail.a};
 E.registerStreetActors(null,null,null,null,()=>[b]);
 E.step(g,{reverse:true},.05,false);
 assert.ok(g.accident?.contact?.trailer&&g.damage.panel.part==='trailer');
 assert.deepEqual(g.trailerState.pose,{x:g.x,y:g.y,a:g.a});
 assert.ok(E.playerBodies(g).every(body=>!E.npcContact(body,b)));
}
console.log('PASS glancing scrape and reverse trailer collision');
