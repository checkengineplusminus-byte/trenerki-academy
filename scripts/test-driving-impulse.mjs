import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false});
const car=E.R.vehicles.findIndex(v=>v.model==='125p');
const road=E.roads.find(r=>!r.urban&&!r.oneway&&!r.station&&!r.feature.closed&&r.len>1600&&r.width>8);
const p=E.lane(road,1,350),yaw=road.a;
const state=(index=car)=>{
 const g=E.fresh(index,false,'city');
 Object.assign(g,{...p,a:yaw,t:10,worldT:50,roadQuiz:null,turnHelp:false,emergencyNext:1e10,traffic:[]});
 return g;
};
const travel=d=>Math.hypot(d.motion.x,d.motion.y);
const rear=({offset=0,index=car,kind='car',model='125p',head=false,blocked=false}={})=>{
 const g=state(index),n={id:'target',kind,model,dir:1,d:350,road:road.id,v:0,wait:0};
 const d=(E.actorLength(n)+E.playerLength(g))/2;
 Object.assign(g,E.orientedPoint(p.x,p.y,yaw,-d+.02,offset),{v:14});
 if(head)Object.assign(n,{v:14,dir:-1,d:road.len-350,lateral:-road.width*.25});
 E.restoreTrailer(g,{});g.traffic=[n];
 if(blocked)g.traffic.push({...n,id:'blocker',dir:1,d:350+E.actorLength(n)+.05,v:0,lateral:undefined});
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,n);
 assert.equal(g.accident.wreck.id,n.id);
 assert.ok(n.damage.motion,'target must respond to the impulse');
 assert.deepEqual(E.cleanDamage(n.damage),n.damage);
 return {g,n};
};
const left=rear({offset:-.75}),right=rear({offset:.75}),straight=rear();
assert.ok(Math.abs(straight.n.damage.motion.a)<.0001);
assert.ok(Math.abs(left.n.damage.motion.a)>.2);
assert.ok(left.n.damage.motion.a*right.n.damage.motion.a<0,'opposite contact sides reverse the spin');
assert.ok(Math.abs(left.n.damage.motion.a+right.n.damage.motion.a)<1e-6);
assert.ok(travel(rear({model:'126p'}).n.damage)>travel(rear({kind:'bus',model:null}).n.damage)*3);
const pinned=rear({head:true,blocked:true}),open=rear({head:true});
assert.ok(travel(pinned.n.damage)<.1);
assert.ok(travel(pinned.g.damage)>travel(open.g.damage)*.95,'a pinned opponent cannot cancel our rebound');
for(const index of [E.R.vehicles.findIndex(v=>v.type==='motorcycle'),E.R.vehicles.findIndex(v=>v.cat==='B+E')]){
 const {g,n}=rear({index});
 assert.ok(travel(n.damage)>.12);
 if(E.vehicle(index).trailer)assert.deepEqual(g.trailerState.pose,{x:g.x,y:g.y,a:g.a});
 else assert.ok(g.accident.playerFall);
}

// Run the normal input and swept contact paths, including a saved street
// car. A shallow graze keeps rolling, while a direct parking nudge stops.
for(const dt of [.025,.05])for(const side of [-1,1]){
 const g=state(),v=E.vehicle(car);
 Object.assign(g,E.orientedPoint(p.x,p.y,yaw,-1.8,-side*(v.width+.04)),{v:4});
 E.restoreParkedDamage(g,{streetParked:[{id:'street-1',sourceId:'garage-1',trainingIndex:car,borrowed:true,...p,a:yaw}]});
 g.a+=side*.08;
 E.step(g,{},dt,true,true);
 assert.ok(!g.accident&&g.v>3.4);
 assert.equal(g.scrape?.kind,'scrape');assert.equal(g.scrape.side,side);
 assert.equal(g.damage.scuffs.length,1);
 assert.equal(g.streetParked[0].damage.scuffs.length,1);
 assert.equal(E.playerContacts(g,[]).length,0);
 const saved=JSON.parse(JSON.stringify(g));
 E.restoreParkedDamage(saved,saved);
 assert.deepEqual(saved.streetParked[0].damage,g.streetParked[0].damage);
}
{
 const g=state(),v=E.vehicle(car);
 Object.assign(g,E.orientedPoint(p.x,p.y,yaw,-v.length-.005),{v:1.35});
 E.restoreParkedDamage(g,{streetParked:[{id:'street-1',sourceId:'garage-1',trainingIndex:car,...p,a:yaw}]});
 E.step(g,{},.05,true,true);
 assert.equal(g.scrape?.kind,'touch');
 assert.ok(!g.accident&&g.v===0&&!g.damage?.scuffs);
 const at=g.scrape.at,dist=g.dist;
 for(let i=0;i<35;i++)E.step(g,{gas:true},.025,true,true);
 assert.ok(!g.accident&&g.scrape.at===at&&g.dist-dist<.003,'a resting bumper stays quiet and earns no distance');
 for(let i=0;i<30;i++)E.step(g,{reverse:true},.025,true,true);
 assert.ok(!g.accident&&g.v<0&&g.dist>dist+.15,'backing away is unrestricted');
}
// Parking templates are shared across sessions, unlike a street vehicle.
{
 const v=E.vehicle(car),g=state(),other=state();
 let target;
 for(const n of E.parkedCars.slice(0,100)){
  if(n.kind!=='car')continue;
  Object.assign(g,E.orientedPoint(n.x,n.y,n.a,-1.65,-(v.width+E.actorWidth(n))/2-.04),{v:4,a:n.a+.08});
  const contacts=E.playerContacts(g,[]);
  if(contacts.length===1&&contacts[0].id===n.id){target=n;break;}
 }
 assert.ok(target);
 const template=JSON.stringify(target);
 E.step(g,{},.025,true,true);
 assert.equal(g.scrape?.id,target.id);
 assert.equal(JSON.stringify(target),template);
 const mark=s=>E.parkedNear(target.x,target.y,2,s).find(n=>n.id===target.id).damage?.scuffs;
 assert.equal(mark(g)?.length,1);assert.equal(mark(other),undefined);
 const saved=JSON.parse(JSON.stringify(g));
 E.restoreParkedDamage(saved,saved);
 assert.deepEqual(mark(saved),mark(g));
 // When a customer leaves, the scuff travels with the car.
 const market=E.urbanSites.find(site=>site.kind==='market');
 const bay=E.parkedCars.find(n=>n.site===market.id);
 other.parkedOverrides={[bay.id]:{model:bay.model,color:bay.color,damage:g.parkedOverrides[target.id].damage}};
 const departure=E.beginParkingDeparture(other,bay);
 assert.deepEqual(departure.damage.scuffs,mark(g));
 assert.notEqual(departure.damage,other.parkedOverrides[bay.id].damage);
}
console.log('PASS collision torque, mass, independent rebound, motorcycle, trailer and light bodywork contact.');
