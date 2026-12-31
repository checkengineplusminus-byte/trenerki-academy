import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false});
const index=E.R.vehicles.findIndex(v=>v.model==='125p'),v=E.vehicle(index);
const road=E.roads.find(r=>!r.urban&&!r.oneway&&!r.station&&!r.feature.closed&&r.len>1600&&r.width>8);
const length=v.length,width=v.width;
function collide({speed=13,offset=0,other=0,kind='rear',obstacle=false,grip=1}={}){
 const g=E.fresh(index);
 const n={id:'contact',kind:kind==='bus'?'bus':'car',model:kind==='bus'?undefined:'125p',dir:1,d:350,road:road.id,v:other,wait:0};
 const p=E.npcPoint(n);
 if(kind==='head')Object.assign(n,{dir:-1,d:road.len-350,lateral:-road.width*.25});
 const turn=kind==='side'?Math.PI/2:0,d=kind==='graze'?0:(turn?width:E.actorLength(n))*.5+length*.5-.025;
 Object.assign(g,E.orientedPoint(p.x,p.y,road.a+turn,-d,kind==='graze'?width-.025:offset),{a:road.a+turn,v:speed,t:10,worldT:50,roadQuiz:null,weather:{grip}});
 g.traffic=[n];
 if(obstacle)g.traffic.push({...n,id:'third',d:350+length+.85,v:0});
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,n);
 assert.ok(g.accident.wreck&&g.accident.impact);
 assert.equal(g.v,0);assert.equal(n.v,0);
 assert.equal(g.accident.phase,'quiz');assert.ok(E.accidentQuestion(g));
 return {g,n,w:g.accident.wreck};
}
const dist=d=>d.motion?Math.hypot(d.motion.x,d.motion.y):0;
const tap=collide({speed:1.6}),rear=collide(),head=collide({kind:'head',other:13}),lorry=collide({kind:'bus'}),side=collide({kind:'side',offset:.8});
assert.equal(dist(tap.g.damage),0);
assert.ok(dist(rear.w.damage)>dist(rear.g.damage)&&dist(rear.g.damage)>1);
assert.ok(dist(lorry.w.damage)<dist(rear.w.damage)*.3,'mass limits displacement');
assert.ok(rear.g.damage.motion.x>0&&head.g.damage.motion.x<0,'rear contact coasts, head-on rebounds');
assert.ok(Math.abs(side.w.damage.motion.a)>.15);
assert.ok(dist(collide({speed:6,grip:.63}).w.damage)>dist(collide({speed:6}).w.damage),'wet road lengthens skid');
const graze=collide({kind:'graze'});
assert.ok(graze.g.damage.severity<.02&&dist(graze.w.damage)<.06&&dist(graze.g.damage)>2);
assert.equal(E.impactEffects(graze.g,50.2).debris.length,0);
const blocked=collide({obstacle:true});
assert.ok(dist(blocked.w.damage)<.88&&dist(blocked.w.damage)>.35);
assert.ok(!E.npcContact(blocked.w,{...E.npcPoint(blocked.g.traffic[1]),a:road.a,length,width}));
const still=collide({speed:0,kind:'head',other:15});
assert.ok(dist(still.g.damage)>dist(still.w.damage),'struck stationary car is pushed');
let count=0;
for(const kind of ['side','head','rear','bus'])for(const offset of [-.75,0,.75])for(const speed of [3,7,12,18,23,31]){
 const {g,n,w}=collide({speed,offset,kind,other:kind==='head'?speed:0});
 assert.ok(g.damage.motion&&w.damage.motion);
 assert.deepEqual(E.cleanDamage(g.damage),g.damage);
 assert.deepEqual(E.npcPoint(n),{x:w.x,y:w.y});assert.equal(E.npcHeading(n),w.a);
 const own={x:g.x,y:g.y,a:g.a,length,width};
 assert.deepEqual(E.cleanDamage(w.damage),w.damage);
 if(n.kind==='car'){
  const copy=E.fresh(index);Object.assign(copy,{x:g.x,y:g.y,a:g.a,worldT:g.worldT});
  E.restoreNearbyTraffic(copy,{worldT:50,nearTraffic:E.nearbyTrafficSave(g)});
  assert.deepEqual(E.npcPoint(copy.traffic[0]),{x:w.x,y:w.y});
 }
 let previous=0;
 for(let i=0;i<=90;i++){
  const now=50+i/60;
  const a=E.impactPose(own,g.damage,now),b=E.impactPose(w,w.damage,now);
  const moved=Math.hypot(a.x-g.damage.x,a.y-g.damage.y);
  assert.ok(moved<5&&moved>=previous-1e-7,'no snap back to point of impact');
  previous=moved;
  assert.ok(!E.npcContact(a,b),JSON.stringify({kind,offset,speed,i}));
 }
 assert.deepEqual(E.impactPose(own,g.damage,52),own);
 count++;
}
assert.equal(E.cleanDamage({severity:.4,motion:{x:999,y:0,a:0,seconds:1}}).motion,undefined);
{
 const g=E.fresh(index),p=E.lane(road,1,350);
 Object.assign(g,E.orientedPoint(p.x,p.y,road.a,-length-.03),{a:road.a,t:10,v:13,worldT:50,roadQuiz:null});
 E.restoreParkedDamage(g,{streetParked:[{id:'street-1',sourceId:'garage-1',trainingIndex:index,borrowed:true,...p,a:road.a}]});
 E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,g.streetParked[0]);
 const w=g.accident.wreck;
 assert.ok(w.parked&&dist(w.damage)>2);
 const restored=JSON.parse(JSON.stringify(g));
 E.restoreParkedDamage(restored,restored);
 assert.equal(restored.streetParked[0].x,w.x);
 assert.equal(restored.accident.wreck.y,w.y);
 assert.equal(E.parkedCollision(restored),null);
}
console.log('PASS',count,'two-body slides through rest, saved traffic, side swipe, clearance and grip.');
