import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';

const E=engine({population:false});
const roads=E.roads.filter(r=>(r.motorway||r.expressway)&&r.len>20000);
assert.ok(roads.some(r=>r.motorway)&&roads.some(r=>r.expressway));
let cases=0;
for(const r of roads){
  const right=r.width/4;
  // Drive the real spawn tick. The observed A2 case inserts a tanker
  // at 5 m/s only 6.3 m ahead of the Jelcz doing 17 m/s.
  function spawn(distance,speed,lateral,allowed){
    const g=Object.assign(E.fresh(),E.lane(r,1,160),{
      a:r.a,worldT:.489,actorSeq:31,turnHelp:false,freeDrive:true
    });
    const truck={id:'existing',kind:'car',model:'jelcz',road:r.id,dir:1,
      d:160+distance,v:speed,wait:0,lateral};
    g.traffic=[truck];
    E.step(g,{},.025,true);
    assert.ok(g.traffic.includes(truck)&&truck.d>160+distance&&!truck.crashed);
    const inserted=g.traffic.filter(n=>n!==truck&&n.road===r.id&&n.d>truck.d);
    assert.equal(inserted.length>0,allowed,JSON.stringify({road:r.id,distance,speed,lateral}));
    cases++;
  }
  for(const v of [17,20,25,32]){
    spawn(208,v,right,false);
    spawn(208,v,-right,true);
    spawn(80,v,right,true);
    spawn(208,5-(v-17)/5,right,true);
  }
  // The player is outside the NPC array. Low grip at high speed can
  // extend the braking distance even beyond the default spawn band.
  for(const [grip,v,side,allowed] of [
    [.6,45,1,false],[.6,45,-1,true],[1,45,1,true],[.6,20,1,true]
  ]){
    const g=Object.assign(E.fresh(),E.lane(r,1,160,side*right),{
      a:r.a,worldT:.489,actorSeq:31,turnHelp:false,freeDrive:true,v,weather:{grip}
    });
    E.step(g,{},.025,true);
    assert.equal(g.traffic.some(a=>a.road===r.id&&a.d>160),allowed,
      JSON.stringify({road:r.id,grip,v,side}));
    cases++;
  }
}
console.log('PASS motorway and expressway spawn spacing', {roads:roads.length,cases});
