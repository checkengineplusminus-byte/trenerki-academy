// Exercise every cycling route. Rebuild the actual four corners of the
// ribbon at each join, including the outer edges of white crossing marks.
import assert from 'node:assert/strict';
import '../public/academy/driving-residents.js';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),D=globalThis.DriveHabitat;
const seen=new Set(),ribbons=new Map();
let benches=0,visits=0,length=0;
function ribbon(seg){
 if(!ribbons.has(seg))ribbons.set(seg,[E.cyclePoint(seg,0,-1.55),E.cyclePoint(seg,seg.len,-1.55),
  E.cyclePoint(seg,seg.len,1.55),E.cyclePoint(seg,0,1.55)]);
 return ribbons.get(seg);
}
function separated(o,poly){
 const c=Math.cos(o.a),s=Math.sin(o.a);
 const axis=(x,y)=>{
  const radius=(Math.abs(x*c+y*s)*o.length+Math.abs(y*c-x*s)*o.width)*.5;
  const q=poly.map(p=>x*(p.x-o.x)+y*(p.y-o.y));
  return Math.min(...q)>radius||Math.max(...q)<-radius;
 };
 return axis(c,s)||axis(-s,c)||poly.some((p,i)=>{
  const q=poly[(i+1)%4];return axis(p.y-q.y,q.x-p.x);
 });
}
function audit(o){
 for(const seg of E.cycleSegmentsNear(o.x,o.y,.5*Math.hypot(o.length,o.width)+2))
  assert.ok(separated(o,ribbon(seg)),o.id+' intersects route '+seg.route);
}
function check(o,plot=false){
 if(seen.has(o.id))return;
 seen.add(o.id);audit(o);
 if(!plot||o.type>3)return;
 benches++;
 for(const phase of [0,1.5,3,18,45,47.99]){
  const v=D.visit(o,{minute:720,t:phase+93-o.seed%93,hit:0});
  assert.ok(v&&v.scene===o.id&&!!v.seated===(phase===18),o.id);
  audit({...v,length:.96,width:.78});
  visits++;
 }
}
for(const route of E.cycleRoutes){
 length+=route.length;
 for(let d=0,i=0;d<route.length+100;d+=100){
  const u=Math.min(route.length,d);
  while(i+1<route.segments.length&&route.segments[i+1].start<u)i++;
  const seg=route.segments[i],q=E.cyclePoint(seg,u-seg.start);
  for(const o of D.placeSet(E,q.x,q.y,107))if(!o.plant)check(o,true);
  for(const o of E.fixedStreetBodies(q.x,q.y,80))check(o);
 }
}
for(const d of E.settlementDetails)check({...d,x:d.x+d.w/2,y:d.y+d.h/2,a:0,length:d.w,width:d.h});
assert.ok(length>80000&&benches>300&&seen.size>10000);
// A real occupied bench used to sit across this route. A second view must
// find the same supporting seat and the same contact point outside it.
const benchAt=x=>D.placeSet(E,x,22452.08002,107).find(o=>o.id==='plot-234-2-1-secondary');
const b=benchAt(13986.48);
assert.ok(b?.seat);assert.deepEqual(benchAt(13950),b);
assert.ok(Math.hypot(b.x-13986.48,b.y-22452.08002)>2);
console.log('PASS', {routes:E.cycleRoutes.length,length,fixtures:seen.size,benches,visits});
