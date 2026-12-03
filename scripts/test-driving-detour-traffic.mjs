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

// Wierzbica south: an overtaking vehicle used to jump back into the learner at
// a boundary between two geometry segments of the same uninterrupted road.
const boundary=E.locate(65490.5,24302,1.33).r;
for(const model of ['jelcz','tanker','komar'])for(const dir of [1,-1]){
 const out=E.followingContinuation(boundary,dir),g=E.fresh();
 assert.ok(out&&boundary.name===out.r.name);
 const v={id:'overtaker',kind:'car',model,road:boundary.id,dir,d:boundary.len-.2,v:9,lateral:-boundary.width*.25,pass:{id:'player',age:2},signal:-1,wait:0};
 Object.assign(g,E.lane(out.r,out.dir,1),{a:out.a,worldT:100,emergencyNext:1e12});
 const previous=E.npcPoint(v);
 g.traffic=[v];E.advanceWorld(g,.05);
 assert.equal(v.road,out.r.id);
 const p=E.npcPoint(v);
 assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y)<.9,'smooth physical movement across segment boundary');
 assert.ok(!E.playerContact(g,p,E.npcHeading(v),E.actorLength(v),E.actorWidth(v)),'no collision beside an overtaking vehicle');
 const behind={...E.lane(boundary,dir,boundary.len-.4),road:boundary.id,dir,id:'learner',v:3,length:4.6};
 assert.equal(E.returnLaneClear(out.r,out.dir,p,[behind],v.id,v.v,E.actorLength(v)),false,'wait for a vehicle still on the adjoining segment');
}
console.log('PASS Wierzbica overtaking across segment boundaries in both directions for Jelcz, tanker and Komar');

// Reproduce the low-speed contact from Wierzbica with a stopped learner.
const roadside=E.locate(65519,24456,1.38).r;
for(const model of ['shl','junak']){
 const game=E.fresh(),d=roadside.len*.52;
 Object.assign(game,E.lane(roadside,1,d),{a:roadside.a,worldT:100,emergencyNext:1e12});
 const bike={id:'same-side-motor',kind:'car',model,lateral:roadside.width*.25+1.42,
  d:d+.35,dir:1,road:roadside.id,v:0,wait:0,signal:0};
 for(let tick=0;tick<30;tick++){
  game.traffic=[bike];E.advanceWorld(game,.05);
  assert.ok(!E.playerContact(game,E.npcPoint(bike),E.npcHeading(bike),E.actorLength(bike),E.actorWidth(bike)),
   model+' must keep clear while moving laterally beside a stopped vehicle');
 }
}
console.log('PASS SHL and Junak leave room beside a stopped car');
