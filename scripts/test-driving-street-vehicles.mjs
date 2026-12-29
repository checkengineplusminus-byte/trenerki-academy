// Exercise every authored parking space using the same foot clearance,
// target selection, transfer and driving physics as the UI.
import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
import player from '../public/academy/driving-player.js';
import careers from '../public/academy/driving-careers.js';

const E=worldEngine({population:false}),P=player.create(E);
function approach(g,n,pose=n){
 const p=g.playerAvatar={version:1,outside:true,id:'player-avatar',walkDistance:50,v:0,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
 const bodies=E.pedestrianSceneBodies(g,pose.x,pose.y,16);
 for(const gap of [.45,.36,.64,1.2])for(const side of [-1,1])for(const u of [0,.12,-.14,.32,-.28]){
  Object.assign(p,E.orientedPoint(pose.x,pose.y,pose.a,E.actorLength(n)*u,side*(E.actorWidth(n)*.5+gap)),{a:pose.a-side*Math.PI/2});
  if(bodies.some(b=>E.pedestrianClearance(p,b)<.34))continue;
  if(P.seatTarget(g)?.n.id===n.id)return;
 }
 assert.fail('No usable door: '+n.id);
}
function near(n){
 return Object.assign(E.fresh(),{x:n.x+20,y:n.y,a:n.a,worldT:36000,handbrake:true,braking:true});
}
const models=new Set();
for(const n of E.parkedCars){
 const g=near(n),score=g.score;
 approach(g,n);
 assert.equal(P.enter(g).code,'switched',n.id);
 assert.equal(E.vehicle(g.index).model,n.model);
 assert.equal(g.streetCar.color,n.color);
 assert.ok(!g.pursuit&&!P.active(g));
 assert.equal(E.parkedNear(n.x,n.y,3,g).some(a=>a.id===n.id),false);
 assert.equal(E.parkedCollision(g),null);
 assert.ok(E.parkedNear(n.x,n.y,3,E.fresh()).some(a=>a.id===n.id),'map template must not change');
 assert.equal(g.streetParked.length,1);
 E.step(g,{gas:true},.05,false);
 assert.ok(g.v>0&&Math.hypot(g.x-n.x,g.y-n.y)>.00001,n.id);
 assert.equal(g.score,score,'no penalty for using a marked bay '+n.id);
 models.add(n.model);
}
console.log('PASS',E.parkedCars.length,'parked vehicles across',models.size,'models, first powered step and immutable map');

// Re-enter the original car after a reload. A street vehicle of a model
// offered for sale keeps its paint, but cannot be sold for points.
{
 const n=E.parkedCars.find(n=>n.model==='komis-b2'),g=near(n),original=g.index;
 g.fuel=17;g.wheelDamage=[.2,.1,0,0];g.damage={severity:.23,side:1,angle:0};g.bank=400;
 approach(g,n);
 const r=P.enter(g,()=>careers.captureVehicle(E,g));assert.ok(r.ok);
 const snapshot=JSON.parse(JSON.stringify(g)),copy=Object.assign(E.fresh(g.index),{x:g.x,y:g.y,a:g.a,worldT:g.worldT,bank:g.bank});
 E.restoreGarage(copy,snapshot);E.restoreParkedDamage(copy,snapshot);
 assert.equal(copy.index,g.index);assert.deepEqual(copy.streetCar,g.streetCar);
 assert.equal(E.ownsVehicle(copy,copy.index),false);
 assert.equal(E.sellVehicle(copy,copy.index),false);
 assert.equal(copy.bank,400);
 assert.equal(careers.captureVehicle(E,copy),null);
 assert.equal(copy.streetParked.length,1);
 approach(copy,copy.streetParked[0]);
 assert.equal(P.enter(copy).code,'switched');
 assert.equal(copy.streetCar,null);assert.equal(copy.index,original);
 assert.equal(copy.fuel,17);assert.deepEqual(copy.wheelDamage,[.2,.1,0,0]);
 assert.equal(copy.damage.severity,.23);
 assert.equal(copy.streetParked.length,1);assert.equal(copy.streetParked[0].model,n.model);
 assert.equal(copy.streetParked[0].color,n.color);assert.equal(copy.bank,400);
 const malformed=E.fresh();
 E.restoreParkedDamage(malformed,{streetParked:[null,{},...copy.streetParked.map(v=>({...v,x:Infinity}))]});
 assert.equal(malformed.streetParked.length,0);
}
const r=E.roads.find(r=>!r.oneway&&!r.urban&&!r.motorway&&!r.expressway&&!r.station&&r.len>700&&!r.feature.roundabout&&!r.feature.parking&&!r.feature.closed);
for(const v of E.R.vehicles.filter(v=>v.model&&!v.price)){
 const n={kind:'car',id:'npc-125',road:r.id,d:r.len*.5,dir:1,model:v.model,v:5,color:'#412a72',wait:0};
 const at={...E.npcPoint(n),a:E.npcHeading(n)},g=near(at);
 g.traffic=[n];approach(g,n,at);
 g.practicalExamActive=true;assert.equal(P.enter(g).code,'activity');assert.equal(g.traffic[0],n);
 g.practicalExamActive=false;assert.equal(P.enter(g).code,'stolen');
 assert.equal(g.traffic.length,0);assert.equal(E.vehicle(g.index).model,v.model);
 assert.equal(g.pursuit.phase,'chase');assert.equal(E.switchVehicle(g,E.defaultVehicle),false);
 assert.ok(Math.hypot(g.x-at.x,g.y-at.y)<.001);
 assert.equal(g.streetCar.color,n.color);assert.equal(g.bank,0);
}
console.log('PASS street models, moving actors, protected exams, garage, damage, fuel and reload.');
