import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
import C from '../public/academy/driving-careers.js';
const E=worldEngine({population:false}),g=E.fresh();
const tick=()=>{g.worldT+=.1;return C.tick(E,g,.1)};
assert.equal(C.projects(g).length,5);
assert.equal(C.dispatchConstruction(E,g,0).ok,false,'licence required');
E.hasDrivingLicence=()=>true;
const site=(t,dir=1)=>{
 const r=E.roads[t.road];Object.assign(g,E.lane(r,dir,dir===1?t.u:r.len-t.u),{a:r.a+(dir===-1?Math.PI:0),v:0,handbrake:true});
 for(let i=0;i<25;i++)tick();
};
const bank=g.bank;
g.worldT=100;
let total=0,meters=0;
for(let i=0;i<5;i++){
 assert.ok(C.dispatchConstruction(E,g,i).ok,'first offer '+i);
 assert.ok(C.cancel(E,g).ok);
 assert.equal(C.projects(g)[i].stage,0);
 let previous=null;
 for(let j=0;j<3;j++){
  let out=C.dispatchConstruction(E,g,i);
  assert.ok(out.ok,i+' · '+j+' '+out.reason);
  assert.equal(out.job.lot,j);
  if(previous!=null)assert.equal(out.job.delivery.site,previous);
  previous=out.job.delivery.site;
  const raw=JSON.parse(JSON.stringify(g.career));
  C.restore(E,g,{...raw,active:{...raw.active,lot:99}});
  assert.equal(g.career.active,null,'invalid lot');
  C.restore(E,g,raw);
  const job=g.career.active;
  assert.ok(job);
  const pickup=E.gpsPlan(E.locate(g.x,g.y,g.a),job.pickup,g.index,60000);
  assert.ok(pickup);
  site(job.pickup,pickup.legs.at(-1)?.dir);
  assert.equal(job.phase,'delivery');
  assert.equal(C.settle(E,g).ok,false);
  const path=E.gpsPlan(E.locate(g.x,g.y,g.a),job.delivery,g.index,60000);assert.ok(path);
  // Model the driven trajectory with one-metre samples from the actual road graph.
  g.handbrake=false;
  for(const leg of path.legs){
   const r=E.roads[leg.road];
   for(let u=leg.start;u<leg.end;u+=1){
    const p=E.lane(r,leg.dir,leg.dir===1?u:r.len-u);
    g.dist+=Math.hypot(g.x-p.x,g.y-p.y);
    Object.assign(g,p,{a:r.a+(leg.dir===-1?Math.PI:0),v:10});tick();
   }
  }
  site(job.delivery,path.legs.at(-1).dir);
  assert.equal(job.phase,'ready');meters+=Math.round(job.distance);
  const done=C.settle(E,g);assert.ok(done.ok);total+=job.pay;
  assert.equal(C.settle(E,g).ok,false);
  C.restore(E,g,JSON.parse(JSON.stringify(g.career)));
  assert.equal(C.projects(g)[i].stage,j+1);
  assert.equal(g.career.balance,total);assert.equal(g.bank,bank);
 }
 assert.equal(C.dispatchConstruction(E,g,i).ok,false);
}
console.log("PASS 5 construction firms, 15 physical deliveries on the directed graph,",meters,"sampled metres, saved progression, cancellations and one-time settlement");
