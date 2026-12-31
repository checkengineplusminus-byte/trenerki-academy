import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false,panelEstates:false});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const from=html.indexOf('  function trailerLampActor(');
const lamp=new Function(html.slice(from,html.indexOf('\n  }',from)+4)+';return trailerLampActor;')();
const road=E.roads.find(r=>!r.urban&&!r.oneway&&!r.station&&!r.feature.closed&&r.len>1600&&r.width>8);
const index=E.R.vehicles.findIndex(v=>v.model==='125p'),v=E.vehicle(index);
const rigPose={...E.lane(road,1,350),a:road.a};
let cases=0;
for(const [trainingIndex,rig] of E.R.vehicles.entries())if(rig.trailer){
 for(const side of [-1,1])for(const dt of [.025,.05]){
  const geometry=E.trailerGeometry(rig),trailerState={key:geometry.key,angle:road.a};
  const tail=E.combinationBodies(rigPose,rig,trailerState)[1],g=E.fresh(index);
  const pose=E.orientedPoint(tail.x,tail.y,tail.a,-1.8,-side*((tail.width+v.width)/2+.04));
  Object.assign(g,pose,{a:tail.a,v:4,t:10,worldT:50,roadQuiz:null,turnHelp:false,emergencyNext:1e10,traffic:[]});
  E.restoreParkedDamage(g,{streetParked:[{id:'street-1',sourceId:'garage-1',trainingIndex,...rigPose,trailerState}]});
  g.a+=side*.08;
  E.step(g,{},dt,true,true);
  const tag=rig.cat+' side '+side+' at '+dt;
  assert.ok(!g.accident&&g.scrape?.kind==='scrape'&&g.v>3.4,tag);
  assert.equal(E.playerContacts(g,[]).length,0,tag);
  assert.equal(g.damage.scuffs.length,1,tag);
  const other=g.streetParked[0],damage=other.damage;
  assert.equal(damage.scuffs,undefined,tag+' cab must have clean paint');
  assert.equal(damage.trailerScuffs.length,1,tag);
  const copy=JSON.parse(JSON.stringify(g));
  E.restoreParkedDamage(copy,copy);
  assert.deepEqual(copy.streetParked[0].damage,damage,tag);
  assert.deepEqual(lamp({},copy.streetParked[0],rig,geometry).damage.scuffs,damage.trailerScuffs,tag);
  cases++;
 }
}
assert.equal(cases,24);
console.log('PASS',cases,'separate trailer and cab paint, contact clearance and save restoration');
