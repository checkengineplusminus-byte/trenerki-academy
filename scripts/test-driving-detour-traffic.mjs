import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false});
const r=E.roads.find(r=>r.len>1200&&!r.urban&&!r.oneway&&!r.ramp&&!r.station&&r.width>8);
let cases=0;
for(const [index,v] of E.R.vehicles.entries())for(const side of [-1,1]){
 const g=E.fresh(index),d=r.len/2,offset=side*(r.width/2+4.5),a=r.a;
 const points=[-35,0,35].map(u=>({...E.lane(r,1,d+u,offset),a,road:r.id,dir:1,d:d+u}));
 const path={points,arc:[0,35,70],length:70};
 Object.assign(g,points[1],{a,v:0,worldT:100,emergencyNext:1e12,roadSupport:{path,phase:'open',elapsed:0,road:r.id,dir:1,side,startD:d-35,owner:'detour-bus',clearFor:0}});
 E.restoreTrailer(g,null);
 const bus={id:'detour-bus',kind:'bus',road:r.id,dir:1,d:d-35,v:3,served:true,wait:0,color:'#abc',supportPass:{path,s:0}};
 g.traffic=[bus];
 // The bus approaches a stationary student on an authorised shoulder detour.
 // Its route must stop before the real body, including a trailer's rear end.
 for(let tick=0;tick<500;tick++){
  g.traffic=[bus];E.advanceWorld(g,.05);
  assert.equal(E.playerContact(g,E.npcPoint(bus),E.npcHeading(bus),E.actorLength(bus),E.actorWidth(bus)),false,v.cat+' bus must see student outside the ordinary road');
 }
 assert.ok(bus.supportPass&&bus.supportPass.s<35,'bus waits behind student');
 assert.equal(bus.v,0,'bus stops instead of causing an unavoidable accident');
 // Ordinary off-road recovery also remains visible to traffic.
 g.roadSupport=null;
 for(let tick=0;tick<30;tick++){g.traffic=[bus];E.advanceWorld(g,.05);assert.equal(E.playerContact(g,E.npcPoint(bus),a,E.actorLength(bus),E.actorWidth(bus)),false);}
 Object.assign(g,E.lane(r,1,d+120,0));
 for(let tick=0;tick<800&&bus.supportPass;tick++){g.traffic=[bus];E.advanceWorld(g,.05);}
 assert.equal(bus.supportPass,null,'bus resumes once the route is clear');cases++;
}
console.log('PASS visible learner and trailer on shoulder detour: '+cases+' bus approaches, stops and resumptions');
