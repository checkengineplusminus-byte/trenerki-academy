// Compare independent fills of the neighbourhood cache at real grid edges.
import assert from 'node:assert/strict';
import '../public/academy/driving-residents.js';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),daily=globalThis.DrivingDaily,habitat=globalThis.DriveHabitat;
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const route=[
 [{x:37797.3,y:50555},{x:37797.3,y:50573.1}],
 [{x:16504,y:80702.7},{x:16522.1,y:80702.7}],
 [{x:16513.74067,y:80630.80662},{x:16496.13985,y:80635.02814}]
];
for(const [a,b] of route){
 const addresses=point=>daily.placesNear(E,point.x,point.y,98)
  .filter(p=>distance(p,a)<75&&distance(p,b)<75)
  .map(p=>[p.key,p.kind,p.x,p.y,p.a]).sort();
 const before=addresses(a),after=addresses(b);
 assert(before.length);
 assert.deepEqual(before,after,'moving one cache interval changed the identity of a visible address');
}
console.log('PASS same visible street activities either side of three sector boundaries');

const world=E.fresh(E.defaultVehicle,false,'city'),scene=habitat.create(E);
const zone=E.workZones[0];
Object.assign(world,{x:zone.x,y:zone.y,v:0,worldT:2026});
const sample=()=>scene.frame(world,world.x,world.y,world.worldT,{},[]);
const start=sample(),cones=start.parts.filter(b=>b.type===91&&b.work===zone.id);
assert(cones.length);
let shifted=false;
for(const cone of cones){
 const a=cone.a+Math.PI/2;
 cone.onStrike(cone,world,14,{normal:14,nx:Math.cos(a),ny:Math.sin(a),b:{lever:.1}});
 world.worldT+=.65;
 const item=sample().decor.find(q=>q.place.id===cone.id);
 assert(item&&item.reach===0,'work marker should not fade out when full geometry takes over');
 if(distance(item.place,cone)<.1)continue;
 assert(Math.abs(distance(item.place,world)-item.distance)<1e-6,'the renderer measured to the old anchor');
 shifted=true;break;
}
assert(shifted);
console.log('PASS moved work cone uses current position for visibility and shading');
