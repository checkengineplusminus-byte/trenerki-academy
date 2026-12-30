import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),index=E.defaultVehicle;
const road=E.roads.find(r=>!r.urban&&!r.oneway&&!r.feature.parking&&r.len>1600&&r.width>8);
const car=(id,d,v=0)=>({id,road:road.id,kind:'car',d,v,dir:1,wait:0});
const at=(d=150,idx=index)=>{
 const g=E.fresh(idx,false,'city');
 Object.assign(g,E.lane(road,1,d),{a:road.a,worldT:.02,t:.02,v:0,turnHelp:false,roadQuiz:null,emergencyNext:1e10});
 E.restoreTrailer(g,{});return g;
};
const contact=(g,id)=>E.playerContacts(g,[]).find(c=>c.id===id);
// No physics inputs during a modal, a walk, or a handover. An approaching
// car still has to stop for the parked car even on a long idle tick.
for(const dt of [.025,.05,.10,.25])for(const angle of [0,Math.PI/2,Math.PI]){
 const g=at(),n=car('approach',140,22);
 g.a+=angle;g.traffic=[n];
 for(let i=0;i<1.5/dt;i++){
  E.advanceWorld(g,dt);
  assert.equal(contact(g,n.id),undefined,'parked car penetrated: '+[dt,angle,i]);
 }
 assert.ok(!g.accident&&!n.crashed&&n.d<150&&n.v<.01);
}
// A second vehicle left behind while changing seats is equally solid.
{
 const g=at(193),n=car('rush',140,22),p=E.lane(road,1,150);
 E.restoreParkedDamage(g,{streetParked:[{id:'street-1',sourceId:'garage-6',trainingIndex:index,borrowed:false,...p,a:road.a}]});
 g.traffic=[n];assert.equal(g.streetParked.length,1);
 for(let i=0;i<25;i++)E.advanceWorld(g,.1);
 assert.ok(n.d<150&&n.v<.01,'the previous car must still be present');
}
// Recovery previously ignored every motion while contact persisted, even
// driving straight through the blocking vehicle.
{
 const g=at(),n={...car('held',154),crashed:true,crashAt:g.worldT};
 g.traffic=[n];g.handoverContacts=[n.id];
 assert.ok(contact(g,n.id));const x=g.x,fuel=g.fuel;
 for(let i=0;i<80;i++)E.step(g,{gas:true},.025,true,true);
 assert.ok(!g.accident);assert.equal(g.x,x);assert.equal(g.dist,0);assert.equal(g.fuel,fuel);
 for(let i=0;i<48;i++)E.step(g,{reverse:true},.025,true,true);
 assert.ok(!g.accident&&g.x<x&&g.handoverContacts.length===0);
 g.v=4;for(let i=0;i<40&&!g.accident;i++)E.step(g,{gas:true},.025,true,true);
 assert.equal(g.accident?.wreck?.id,n.id,'new hit after backing away must count');
}
// Both fast and slow devices must catch real traffic and parked collisions.
for(const low of [false,true])for(const speed of [4,18,30]){
 const g=at(),n=car('queue',156,0);
 g.traffic=[n];g.v=speed;
 for(let i=0;i<30&&!g.accident;i++)E.step(g,{gas:true},.025,true,low);
 assert.equal(g.accident?.wreck?.id,n.id);
 assert.ok(g.accident.impact&&g.damage&&n.crashed&&g.v===0);
}
// One sweep crossing a bumper corner while both endpoint samples are clear.
{
 const g=at(),n=car('crossing',150),v=E.vehicle(index),length=E.actorLength(n),width=E.actorWidth(n);
 const p=E.npcPoint(n),ax=(v.length+length)*.5,ay=(v.width+width)*.5;
 Object.assign(g,E.orientedPoint(p.x,p.y,road.a,-ax+.48,-ay-.30));g.traffic=[n];
 const previous={...E.orientedPoint(g.x,g.y,g.a,-.8),a:g.a,length:v.length,width:v.width};
 const actor={...E.orientedPoint(p.x,p.y,g.a,0,-.8),a:g.a,n,length,width};
 assert.ok(!E.npcContact(previous,actor)&&!contact(g,n.id));
 const sweep=E.playerContacts(g,[],g,{...previous,actors:[actor]}).find(c=>c.id===n.id);
 assert.ok(sweep&&sweep.t>0&&sweep.t<1);
 actor.y+=1;assert.ok(!E.playerContacts(g,[],g,{...previous,actors:[actor]}).some(c=>c.id===n.id));
}
// Non-traffic objects use the same pose as rendering and do not get a
// second physical representation in a tow scene.
{
 const g=at(),laser=E.enforcementSites.find(n=>n.kind==='laser');
 Object.assign(g,{x:laser.x,y:laser.y,a:laser.a});
 const c=contact(g,'laser-'+laser.id);assert.ok(c?.fixture?.parked);
 g.streetCar={sourceId:c.id};assert.equal(contact(g,c.id),undefined);g.streetCar=null;
 g.v=8;E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,c.hit,null,c.fixture);
 assert.ok(g.damage&&g.accident.impact&&!g.accident.wreck);
}
{
 const g=at();g.roadSupport={road:road.id,dir:1,side:1,startD:150,elapsed:0,phase:'arrival',path:{}};
 const p=E.roadSupportView(g).truck;Object.assign(g,{x:p.x,y:p.y});
 assert.equal(contact(g,'road-support')?.fixture?.length,8);
}
{
 const g=at(),farm=E.farmPose(E.farmSites[0],g.worldT);
 Object.assign(g,{x:farm.x,y:farm.y});assert.equal(contact(g,farm.id)?.hit?.kind,'farm');
}
// The visible inside corner of a turned trailer extends outside the former
// single straight collision box. Parked and moving combinations agree.
{
 const g=at(),idx=E.R.vehicles.findIndex(v=>v.cat==='C+E'),v=E.vehicle(idx);
 const n={...car('articulated',150),learner:7,trainingIndex:idx,trailerState:{key:E.trailerGeometry(v).key,angle:road.a+1.15}};
 const p={...E.npcPoint(n),a:road.a},tail=E.combinationBodies(p,v,n.trailerState)[1];
 const q=E.orientedPoint(tail.x,tail.y,tail.a,-tail.length*.45);Object.assign(g,q);
 assert.ok(!E.playerContact(g,p,p.a,v.length,v.width));
 g.traffic=[n];assert.ok(contact(g,n.id));
 g.traffic=[];g.streetParked=[{...n,...p,street:true,site:null}];assert.equal(E.parkedCollision(g)?.id,n.id);
}
console.log('PASS solid traffic, idle and recovery motion, swept corners, parked police, road support, farm machines and articulated bodies.');
