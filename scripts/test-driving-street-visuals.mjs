// Production projection, real stop geometry, independent simulated drawing surface.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import engine from '../public/academy/driving-world-engine.js';
import routes from '../public/academy/driving-dispatch.js';
import '../public/academy/driving-street-visuals.js';
const E=engine({population:false}),V=globalThis.DrivingStreetVisuals;
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const cameraSource=html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' // Batch the road surface'));
const cameraFor=new Function(cameraSource+';return chaseCamera;')();
let polygons=0,depth=0;
const ctx=new Proxy({globalAlpha:1,save(){depth++;},restore(){depth--;assert.ok(depth>=0);}},
 {get(o,k){return k in o?o[k]:(...args)=>{for(const n of args)assert.ok(typeof n!=='number'||Number.isFinite(n));};}});
const polygon=points=>{for(const p of points)assert.ok(p.every(Number.isFinite));polygons++;};
const draw=(g,j,caches=[],walker=null,angle=0)=>{
 const v=E.vehicle(g.index),pose=walker||g,actors=[];
 const camera=cameraFor(pose.x,pose.y,pose.a+angle,980,680,3,v,1,false);
 const env={g,E,pose,ctx,camera,walker,visualT:g.worldT,shade:c=>c,ambient:.82,polygon,
  visibleVolume:camera.boundsVisible,queueObject:(x,y,paint)=>paint(),pedestrian:p=>actors.push(p)};
 V.draw(env,j,caches);V.vehicle({...env,pose:g});
 for(const p of [...actors,walker].filter(Boolean)){
  assert.ok([p.x,p.y,p.a].every(Number.isFinite));
  if(p.streetBoxes)V.tray(p,polygon);
 }
 assert.equal(depth,0);
 return actors;
};
function park(g,t){
 Object.assign(g,{x:t.x,y:t.y,a:E.direct(E.roads[t.road],t.dir).a,v:0});
}
const bus=E.fresh(E.R.vehicles.findIndex(v=>v.cat==='D'));
const [first,next]=routes.plan(E,bus,'bus');
park(bus,first);
const job={kind:'bus',target:first,id:'work:1-0',boarding:4,alighting:0,progress:0};
const outfits=draw(bus,job).map(p=>p.outfitId);
assert.equal(new Set(outfits).size,4);
let prev=4;
for(let i=1;i<=80;i++){
 job.progress=i/80;
 const visible=draw(bus,job,[],null,-.63);
 assert.ok(visible.length<=prev);prev=visible.length;
 for(const p of visible)assert.ok(outfits.includes(p.outfitId));
}
assert.equal(prev,0);
park(bus,next);
const leave={...job,id:'work:1-1',target:next,boarding:0,alighting:4};
assert.deepEqual(draw(bus,leave).map(p=>p.outfitId),outfits);
bus.career={history:[{id:'work:1',type:'job'}]};
assert.equal(draw(bus,null).length,4);
assert.equal(V.people(bus,20).length,4);
assert.ok(polygons>1000);
const car=E.fresh(),pizza=routes.plan(E,car,'pizza'),order={kind:'pizza',target:pizza[0],pickup:true,id:'work:2-0'};
car.career={active:{instance:'work:2'},history:[]};
park(car,pizza[0]);
assert.equal(draw(car,order)[0].streetBoxes,3);
for(const [i,t] of pizza.slice(1).entries()){
 park(car,t);
 const goal=V.point(E,t),walker={...goal,x:goal.x+1};
 assert.deepEqual(goal,V.point(E,structuredClone(t)));
 assert.ok(E.fixedStreetBodies(goal.x,goal.y,10).every(b=>E.pedestrianClearance(goal,b)>.34));
 draw(car,{kind:'pizza',target:t,id:'work:2-'+(i+1)},[],walker);
 assert.equal(walker.streetBoxes,1);
}
car.career.history.push({id:'work:2',type:'job'});car.career.active=null;
assert.ok(draw(car,null).some(p=>p.streetBoxes===1),'final customer keeps the pizza');
const story=E.fresh();
const [locker,radio]=routes.plan(E,story,'story',0,2,['warehouse','centre']);
E.registerStreetActors((g,r)=>V.people(g,r),null,null,null,(g,r)=>V.solids(g,r));
for(const [t,action] of [[locker,'code'],[radio,'listen']]){
 park(story,t);
 const obj=V.point(E,t);
 draw(story,{kind:'story',action,target:t});
 assert.ok(E.streetSolids(story,24).some(b=>E.pedestrianClearance(obj,b)<0&&b.id?.startsWith('evidence-')));
}
const roam=E.fresh();
for(const t of routes.caches(E)){
 Object.assign(roam,{x:t.x-4,y:t.y,a:0});
 const before=polygons;draw(roam,null,[t]);assert.ok(polygons>before);
 draw(roam,null);assert.equal(V.people(roam,20).length,0);
}
console.log('PASS bus transfers, stable outfits, pizza handoffs, story collisions and 40 projected caches',polygons);
