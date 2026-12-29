import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),nodes=new Set(E.roads.flatMap(r=>[r.A,r.B]));
let count=0,samples=0;
for(const n of nodes){
 const corners=E.junctionFillets(n);
 for(const c of corners){
  assert.ok(c.radius>=2.6&&c.radius<=4.6);
  for(const [r,p] of [[c.a.r,c.rim[0]],[c.b.r,c.rim.at(-1)]]){
   const d=E.projection(r,...p);
   assert.ok(Math.abs(d.dist-r.width/2)<1e-6);
   assert.ok(Math.abs((p[0]-c.x)*r.dx+(p[1]-c.y)*r.dy)<1e-6);
  }
  for(const q of c.rim.slice(1,-1)){
   const X=q[0]-c.x,Y=q[1]-c.y;
   assert.ok(Math.abs(Math.hypot(X,Y)-c.radius)<1e-5);
   const x=c.x+X*1.012,y=c.y+Y*1.012;
   assert.ok(E.locate(x,y,c.a.heading),JSON.stringify({n:n.id,x,y,edges:[c.a.r.id,c.b.r.id]}));
   samples++;
  }
  count++;
 }
}
assert.ok(count>100);
console.log('PASS tangent street corners',count,'and',samples,'driveable edge samples');
