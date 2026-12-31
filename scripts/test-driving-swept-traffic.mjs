// Real lane geometry in Owidz. Every assertion exercises the public engine.
import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false});
const city=E.fresh(E.defaultVehicle,false,'city');
const nearby=E.roadsNear(city.x,city.y,1024);
const road=nearby.find(r=>r.name==='ul. Słoneczna'&&r.len>190&&r.A.x>13999&&r.A.x<14001);
assert.ok(road);
const car=(id,d,dir=1,v=9,kind='car')=>({id,d,dir,kind,v,road:road.id,wait:0,signal:0});
const body=(n,p=E.npcPoint(n))=>({...p,a:p.a??E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)});
function parkedObserver(traffic){
 const g=E.fresh(E.defaultVehicle,false,'city');
 return Object.assign(g,E.lane(road,1,40,11),{a:road.a,traffic,worldT:.01,emergencyNext:1e9});
}
// Aisle width includes two rows of occupied bays. A quarter-width lane
// offset used to drive cars through several bays outside the clinic.
let samples=0,aisles=0;
for(const r of nearby){
 if(!r.feature.siteAisle||r.len<48)continue;
 const near=E.parkedNear((r.A.x+r.B.x)/2,(r.A.y+r.B.y)/2,r.len/2+15);
 if(!near.length)continue;
 aisles++;
 for(const dir of [-1,1])for(let d=12;d<r.len-6;d+=2){
  const moving=body({...car('aisle',d,dir),road:r.id});
  for(const p of near){
   assert.ok(!E.npcContact(moving,body(p,p)),r.name+' at '+d+' crosses '+p.id);
  }
  samples++;
 }
}
assert.ok(aisles>=3&&samples>200);
console.log('PASS',samples,'positions on',aisles,'parking aisles in both directions');
// The head-on trajectories of two narrow riders cross in a single idle
// step. End-of-tick testing alone would let them swap sides undisturbed.
{
 const a=car('first',78,1,16,'cycle'),b=car('second',road.len-82,-1,16,'cycle');
 a.lateral=b.lateral=0;
 const g=parkedObserver([a,b]);
 assert.ok(!E.npcContact(body(a),body(b)));
 E.advanceWorld(g,.25);
 assert.ok(a.crashed&&b.crashed&&!g.accident);
 assert.ok(!E.npcContact(body(a),body(b)));
 assert.ok(E.projection(road,body(a).x,body(a).y).u<E.projection(road,body(b).x,body(b).y).u);
}
console.log('PASS transient NPC contact between clear end poses');
// Each parked scene car is present only for its activity. Traffic must
// slow before the bumper, hold clear and resume after the car leaves.
for(const dt of [.025,.1,.25])for(const angle of [0,.65,Math.PI/2]){
 const n=car('approach',75),g=parkedObserver([n]);
 const p={id:'daily-auto',kind:'car',daily:true,...E.lane(road,1,118),a:road.a+angle};
 let present=true;
 E.registerStreetActors(null,()=>present?[p]:[]);
 for(let i=0;i<8/dt;i++){
  E.advanceWorld(g,dt);
  assert.ok(!E.npcContact(body(n),body(p,p)),'parked car penetration at dt='+dt);
 }
 assert.ok(!n.crashed&&n.braking&&n.d>110&&n.d<118&&n.v<.01);
 present=false;
 for(let i=0;i<4/dt;i++)E.advanceWorld(g,dt);
 assert.ok(!n.crashed&&n.d>121,'released bay must not leave an invisible obstruction');
}
console.log('PASS daily vehicle braking, distance and restart on three clocks and three angles');
// A thin post on the carriageway also blocks a long vehicle, and
// disappearing props leave no stale obstruction on the next physics tick.
{
 const n={...car('coach',76,1,11,'bus'),model:'autosan'};
 const g=parkedObserver([n]),post={id:'prop',...E.lane(road,1,115),a:road.a,length:.12,width:.12,height:2};
 E.registerStreetActors(null,null,null,null,()=>[post]);
 for(let i=0;i<32;i++){
  E.advanceWorld(g,.25);
  assert.ok(!E.npcContact(body(n),post),'coach went through a thin prop');
 }
 assert.ok(n.d>105&&n.d<115&&n.v<.01&&n.braking);
 E.registerStreetActors(null);
 for(let i=0;i<20;i++)E.advanceWorld(g,.25);
 assert.ok(n.d>116);
}
console.log('PASS bus brakes for a thin roadside fixture and resumes on release');
// Sample the entire standard 11.5 m bus in both phases at every platform.
// A point test at the centre misses the rear corner next to the glass.
let baySamples=0;
for(const stop of E.busStops){
 const route=E.busRoutes[stop.routes[0]],r=E.roads[stop.road];
 const routeIndex=route.legs.findIndex(l=>l.stop===stop.id);
 const bus={id:'platform',kind:'bus',route:route.id,routeIndex,road:r.id,dir:stop.dir,d:stop.d,v:0};
 const fixtures=E.streetSolids({x:stop.x,y:stop.y},32),span=E.busBayPose(bus,r).span;
 for(let d=-span;d<=span;d+=.5){
  bus.served=d>0;bus.d=stop.d+d;
  const hull=body(bus);
  for(const b of fixtures)assert.ok(!E.npcContact(hull,b),'bus at stop '+stop.id+' clips '+b.id+' at '+d);
  baySamples++;
 }
}
console.log('PASS',baySamples,'bus poses at',E.busStops.length,'platforms');
