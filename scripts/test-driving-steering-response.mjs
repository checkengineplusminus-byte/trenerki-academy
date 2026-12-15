import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Exercise the real fixed-step steering, banking and heading integration.
const source=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(source+';return worldEngine({population:false});')();
const dt=.025,road=E.roads.find(r=>!r.oneway&&r.len>1200&&!r.feature.closed&&!r.feature.parking&&!r.ramp&&!r.station&&r.width>=9);
assert.ok(road);
let runs=0;
for(const cat of ['B','A','A1','A2','AM']){
 const index=cat==='B'?E.defaultVehicle:E.R.vehicles.findIndex(v=>v.cat===cat);
 assert.ok(index>=0);
 for(const sign of [-1,1])for(const touch of [false,true])for(const speed of [2,5,8,50/3.6]){
  const g=E.fresh(index),origin=E.lane(road,1,300);
  Object.assign(g,origin,{v:speed,a:road.a,turnHelp:false});
  const start=g.a;
  function tick(dir,first=false){
   // Hold the entry speed through the sample to isolate steering response.
   g.v=speed;
   E.step(g,{gas:true,right:dir>0,left:dir<0,touchSteerStart:first&&touch},dt,false);
   assert.ok(!g.accident&&!g.done&&Number.isFinite(g.a));
   return sign*g.steering;
  }
  let last=0;
  for(let i=0;i<10;i++){
   const steer=tick(sign,!i);
   assert.ok(steer>last&&steer<=1,'smooth buildup under held input');
   assert.ok(steer-last<.24,'no first-tick impulse');
   if(!i&&speed<=5)assert.ok(steer<.12,'gentle lock at parking speed');
   if(i===4){
    const angle=sign*E.ang(g.a-start);
    assert.ok(angle>0&&angle<.075,'bounded short tap');
    if(cat==='B'&&touch&&speed===50/3.6)assert.ok(angle>.020,'touch correction still perceptible at 50 km/h');
   }
   last=steer;
  }
  if(cat!=='B')assert.ok(sign*g.bikeBank>0,'bank into turn');
  let centered=false;
  for(let i=0;i<10;i++){
   const steer=tick(-sign,!i);
   assert.ok(steer<last&&last-steer<.24,'bounded reversal');
   if(last>=0&&steer<=0){
    assert.ok(last/8+Math.abs(steer)/9.4<=dt+1e-9,'unwind time plus opposite motion fits in one tick');
    centered=true;
   }
   if(steer<0)assert.ok(centered,'cross neutral before taking opposite lock');
   last=steer;
  }
  assert.ok(last<0);
  for(let i=0;i<14;i++)tick(0);
  assert.equal(g.steering,0,'release returns exactly to centre');
  const heading=g.a;tick(0);
  assert.ok(Math.abs(E.ang(heading-g.a))<1e-7,'release leaves no steering drift');
  runs++;
 }
}
for(const sign of [-1,1]){
 const g=E.fresh(E.defaultVehicle);
 Object.assign(g,E.lane(road,1,300),{a:road.a,turnHelp:false,v:-2});
 for(let i=0;i<6;i++)E.step(g,{reverse:true,left:sign<0,right:sign>0},dt,false);
 assert.ok(sign*E.ang(g.a-road.a)<0,'backing reverses yaw');
 g.v=0;const a=g.a;E.step(g,{left:true},dt,false);
 assert.equal(g.a,a);assert.equal(g.steering,0);
}
console.log('PASS '+runs+' car and motorcycle steering runs, reverse and stationary steering');
