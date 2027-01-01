import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';

const E=engine({population:false}),road=E.roads[3362],lane=road.width/4;
const bus=E.R.vehicles.findIndex(v=>v.cat==='D'&&!v.trailer);
function scene(d,index=bus){
 const g=E.fresh(index);
 Object.assign(g,E.lane(road,1,d),{a:road.a,v:0,t:33,worldT:1400,roadQuiz:null});
 return g;
}
function driver(d,v,lateral=lane){
 return {id:'probe',kind:'car',road:road.id,dir:1,d,v,lateral,wait:0,color:'#ffc020'};
}
function body(n){return {...E.npcPoint(n),a:E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)};}
let frames=0;
for(const dt of [.025,.05,.1,.25]){
 // A stopped commuter behind our bus was sliding across the asphalt while
 // braking as an ambulance arrived. Both speed and odometry read zero.
 const g=scene(430),n=driver(420,0);
 const ambulance={...driver(395,5),id:'ems',kind:'emergency',service:1};
 g.traffic=[n,ambulance];
 const initial=body(n);
 for(let tick=0;tick<1/dt;tick++){
  E.advanceWorld(g,dt);frames++;
  assert.equal(n.v,0);
  assert.deepEqual(body(n),initial,'a stationary car must not slide or rotate');
  assert.ok(!n.pass,'do not attempt to overtake while making way for an ambulance');
  assert.ok(!E.npcContact(body(n),body(ambulance)));
 }
 // Release from a standstill and a faster lane return, in both directions.
 for(const speed of [0,12])for(const side of [-1,1]){
  const g=scene(360),n=driver(410,speed,lane+side);
  g.traffic=[n];
  let turns=false,restored=false;
  for(let tick=0;tick<4/dt;tick++){
   const d=n.d,offset=n.lateral,angle=E.npcHeading(n);
   E.advanceWorld(g,dt);frames++;
   const run=n.d-d,shift=n.lateral-offset,yaw=E.ang(E.npcHeading(n)-road.a);
   assert.ok(Math.abs(shift)<=run*.30+1e-8,'bounded steering even while creeping');
   assert.ok(Math.abs(E.ang(E.npcHeading(n)-angle))<=.52*dt+1e-6,'continuous heading');
   assert.ok(Math.abs(n.lateral-lane)<=Math.abs(offset-lane)+1e-9,'no overshoot');
   assert.ok(!n.crashed&&n.color==='#ffc020');
   if(Math.abs(yaw)>.04){
    turns=true;
    assert.ok(yaw*side<0&&shift*side<0,'body follows the lane change');
    if(!restored){
     const reload=scene(360);reload.worldT=g.worldT;
     E.restoreNearbyTraffic(reload,JSON.parse(JSON.stringify({worldT:g.worldT,nearTraffic:E.nearbyTrafficSave(g)})));
     assert.deepEqual(body(reload.traffic.find(o=>o.id===n.id)),body(n));
     restored=true;
    }
   }
  }
  assert.ok(turns&&restored);
  assert.ok(Math.abs(n.lateral-lane)<.01&&Math.abs(E.ang(E.npcHeading(n)-road.a))<.01,'finish parallel to the lane');
 }
}
// A full-width bus closes the gap. A standard car leaves a clear corridor.
for(const index of [bus,E.defaultVehicle]){
 const g=scene(430,index),n=driver(420,0);
 const ambulance={...driver(395,5),id:'ems',kind:'emergency',service:1};
 for(let tick=0;tick<195;tick++){
  g.traffic=[n,ambulance];
  E.advanceWorld(g,.1);frames++;
  assert.ok(!n.crashed&&!ambulance.crashed);
  assert.ok(!E.npcContact(body(n),body(ambulance)));
  assert.ok(!E.npcContact(body(ambulance),E.playerBodies(g)[0]));
 }
 if(index===bus)assert.ok(ambulance.d<424,'must wait for the wider body');
 else assert.ok(ambulance.d>450&&Math.abs(ambulance.lateral-lane)<.05,'pass the queue and rejoin the lane');
}
console.log('PASS',frames,'traffic frames, bus queues, ambulance priority, smooth steering and mid-merge reloads');
