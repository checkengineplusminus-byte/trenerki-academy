import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';

const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const from=html.indexOf('  function trailerLampActor(');
const lamp=new Function(html.slice(from,html.indexOf('\n  }',from)+4)+';return trailerLampActor;')();
const E=worldEngine({population:false});
const index=E.R.vehicles.findIndex(v=>v.model==='125p'),v=E.vehicle(index);
const road=E.roads.find(r=>!r.urban&&!r.oneway&&!r.station&&!r.feature.closed&&r.len>1600&&r.width>8);
const centre=E.lane(road,1,350),pose={...centre,a:road.a};
const massResponse=(other,speed=12)=>E.impactRecord(
 {...v,x:0,y:0,a:0,v:speed,index},
 {x:(v.length+4)/2,y:0,a:0,v:0,length:4,width:2,...other}
);
for(const model of ['126p','125p','polonez','star','jelcz','autosan','refuse','tanker','wsk','ursus']){
 const trainingIndex=E.R.vehicles.findIndex(v=>v.model===model);
 const moving=massResponse({kind:'car',model}),parked=massResponse({street:true,trainingIndex});
 assert.equal(moving.b.deltaKmh,parked.b.deltaKmh,model+' changed mass when parked');
 assert.equal(moving.a.severity,parked.a.severity);
}
const dv=other=>massResponse(other).b.deltaKmh;
assert.ok(dv({model:'126p'})>dv({model:'125p'}));
assert.ok(dv({model:'125p'})>4*dv({model:'jelcz'}));
assert.ok(dv({kind:'emergency',service:1})>dv({kind:'emergency',service:2}));
for(const kind of ['tram','freight','garbage','bus','farm','tow']){
 assert.ok(dv({kind})<dv({model:'125p'})*.5,kind);
}

// Hit the end of a bent trailer head on, from either side of the road.
// The contact plane follows the trailer even when the cab points elsewhere.
let count=0;
for(const [trainingIndex,rig] of E.R.vehicles.entries())if(rig.trailer){
 for(const offset of [-1.02,-.64,-.23,0,.23,.64,1.02])for(const speed of [6,16]){
  const trailerState={key:E.trailerGeometry(rig).key,angle:E.ang(road.a+offset)};
  const tail=E.combinationBodies(pose,rig,trailerState)[1];
  const g=E.fresh(index);
  Object.assign(g,E.orientedPoint(tail.x,tail.y,tail.a,-(tail.length+v.length)/2+.02),
   {a:tail.a,v:speed,t:10,worldT:50,roadQuiz:null,traffic:[]});
  E.restoreParkedDamage(g,{streetParked:[{id:'street-1',sourceId:'garage-1',trainingIndex,...pose,trailerState}]});
  const other=g.streetParked[0];
  assert.ok(other);
  const initial={...E.orientedPoint(g.x,g.y,g.a,-.2),a:g.a,length:v.length,width:v.width};
  const end={...g,...E.orientedPoint(g.x,g.y,g.a,.2)};
  const touch=E.playerContacts(g,[],end,initial).find(c=>c.id===other.id);
  assert.ok(touch&&Math.abs(touch.t-.525)<.001,'rewind must use trailer panel');
  E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,other);
  assert.equal(g.accident.contact.otherTrailer,true);
  assert.equal(other.damage.panel.part,'trailer');
  assert.deepEqual(E.cleanDamage(other.damage),other.damage);
  const geometry=E.trailerGeometry(rig);
  assert.equal(lamp({},other,rig,geometry).damage,other.damage);
  assert.equal(lamp(other,null,rig,geometry).damage,other.damage);
  assert.equal(lamp({damage:{panel:{part:'vehicle'}}},null,rig,geometry).damage,null);
  assert.ok(Math.abs(g.accident.contact.normal-speed)<1e-6);
  assert.ok(Math.abs(g.accident.contact.angle)<1e-6);
  assert.ok(other.damage.motion,'impact must move the trailer at '+rig.cat+' '+offset);
  assert.ok(Math.hypot(other.damage.motion.x,other.damage.motion.y)>.01);
  assert.equal(other.trailerState.angle,trailerState.angle);
  assert.deepEqual(other.bodies,E.combinationBodies(other,rig,other.trailerState));
  for(let i=0;i<=30;i++){
   const now=50+i/24;
   const own=E.impactPose({x:g.x,y:g.y,a:g.a,length:v.length,width:v.width},g.damage,now);
   const target=E.impactPose(other,other.damage,now);
   assert.ok(!E.npcContact(own,{bodies:E.combinationBodies(target,rig,other.trailerState)}));
  }
  const copy=JSON.parse(JSON.stringify(g));
  E.restoreParkedDamage(copy,copy);
  assert.deepEqual(copy.streetParked[0].bodies,other.bodies);
  count++;
 }
}
console.log('PASS consistent model and service inertia,',count,'articulated impacts through rest and reload.');
