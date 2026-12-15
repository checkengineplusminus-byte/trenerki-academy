import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(src+';return worldEngine({population:false});')();
const car={x:100,y:100,a:0,length:4.5,width:1.8,massKg:1200,v:14};
const contact=(y,massKg=1200,v=0)=>E.impactRecord(car,{...car,x:104.48,y:100+y,massKg,v});
const pose=(d,t)=>E.impactPose(car,{...d,at:10},10+t);
const centre=contact(0),right=contact(.8),left=contact(-.8),heavy=contact(0,18000);
assert.deepEqual(pose(centre.a,0),car);
assert.equal(pose(centre.a,.15).a,0);
assert.ok(pose(right.a,.15).a>0&&pose(left.a,.15).a<0);
assert.ok(Math.abs(pose(right.a,.15).a+pose(left.a,.15).a)<1e-8);
assert.ok(Math.abs(pose(heavy.a,.15).x-car.x)>Math.abs(pose(heavy.b,.15).x-car.x)*5);
assert.deepEqual(pose(contact(0,1200,14).a,.15),car);
assert.deepEqual(pose(right.a,1.5),car);
assert.deepEqual(pose({...right.a,angle:Math.PI,hitAngle:right.a.angle,severity:.98},.15),pose(right.a,.15));
for(const hz of [15,30,60,120])for(let i=0;i<=2*hz;i++){
 const p=pose(right.a,i/hz);
 assert.ok(Math.hypot(p.x-car.x,p.y-car.y)<.4&&Math.abs(p.a)<.3);
}
const road=E.roads.find(r=>r.len>700&&!r.oneway&&!r.station&&!r.feature.closed);
for(const type of ['motorcycle','moped']){
 const index=E.R.vehicles.findIndex(v=>v.type===type);assert.ok(index>=0);
 for(const speed of [1,14]){
  const g=E.fresh(index);
  Object.assign(g,E.lane(road,1,250),{a:road.a,v:speed,worldT:50,t:20,roadQuiz:null});
  const hit={id:'impact-target',kind:'car',model:'125p',road:road.id,dir:1,d:250+(E.playerLength(g)+E.classicProfile('125p').length)/2-.05,v:0,wait:0};
  g.traffic=[hit];
  assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,hit));
  if(speed===1){assert.equal(E.fallenPlayerBike(g),null);continue;}
  const before=[g.x,g.y,g.a,g.bank,g.dist];
  assert.equal(E.fallenPlayerBike(g).n.fallRoll,0);
  assert.ok(E.fallenRiders(g).some(r=>r.id==='fallen-player'&&r.helmet));
  assert.equal(g.accident.wreck.id,hit.id);
  E.tickAccident(g,.3);const mid=E.fallenPlayerBike(g);
  assert.ok(Math.abs(mid.n.fallRoll)>0&&Math.abs(mid.n.fallRoll)<1.43);
  const saved=JSON.parse(JSON.stringify(g));E.restoreAccidentQuiz(saved);
  assert.deepEqual(E.fallenPlayerBike(saved),mid);
  E.tickAccident(g,1);assert.ok(Math.abs(E.fallenPlayerBike(g).n.fallRoll)>1.4);
  assert.deepEqual(before,[g.x,g.y,g.a,g.bank,g.dist]);
 }
}
for(const kind of ['cyclist','motorcyclist']){
 const rider={id:'test',x:0,y:0,a:0,v:14,kind};
 const sample=(t,bodies=[])=>E.fallenTwoWheelers({accident:{victim:E.makeTwoWheelFall(rider,bodies,0),arrivalElapsed:t},traffic:[]})[0].p;
 assert.equal(sample(0).x,0);
 assert.ok(sample(.2).x>0&&sample(.2).x<sample(.6).x&&sample(.6).x<sample(1).x);
 assert.ok(sample(1).x<=1.56&&sample(1).x===sample(4).x);
 assert.ok(sample(1,[{...car,x:3.5,y:0}]).x<=.35);
}
console.log('PASS directional rebound, damped yaw, motorcycle and moped separation, impact save and bounded two-wheel slides.');
