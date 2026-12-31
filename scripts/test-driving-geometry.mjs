import assert from "node:assert/strict";
import worldEngine from "../public/academy/driving-world-engine.js";
const E=worldEngine({population:false,panelEstates:false});
const straight=E.roads.find(r=>r.len>1200&&!r.oneway&&!r.ramp&&!r.feature.closed&&r.width>=9);
const vehicles=E.R.vehicles;
const indices=vehicles.flatMap((v,i)=>!v.model||v.physical||["moped","motorcycle"].includes(v.type)?[i]:[]);
// Sample the rear of the towing vehicle rather than the trailer, which tracks
// a different tangent. The ordering of tyre traces differs on rigid bodies.
function rearAxle(g,v){
 const w=E.combinationWheels(g,v,g.trailerState);
 if(w.length===2)return w[0];
 const i=v.trailer?2:0;
 return {x:(w[i].x+w[i+1].x)*.5,y:(w[i].y+w[i+1].y)*.5};
}
let runs=0,maxError=0;
for(const index of indices){
 const v=vehicles[index];let error=0,maxYaw=0;
 for(const dir of [-1,1])for(const sign of [-1,1])for(const dt of [.025,.05]){
  const g=Object.assign(E.fresh(index),E.lane(straight,1,300),{a:straight.a,v:dir*1.8,turnHelp:false});
  for(let step=0;step<Math.round(.65/dt);step++){
   const p=rearAxle(g,v),a=g.a;
   E.step(g,{gas:dir>0,reverse:dir<0,right:sign>0,left:sign<0},dt,false);
   const q=rearAxle(g,v),yaw=E.ang(g.a-a),mid=a+yaw*.5;
   assert.ok(dir*sign*yaw>0&&!g.accident,"unexpected steering direction on "+v.cat);
   error=Math.max(error,Math.abs((q.y-p.y)*Math.cos(mid)-(q.x-p.x)*Math.sin(mid)));
   maxYaw=Math.max(maxYaw,Math.abs(yaw/(dt*g.v)));
  }
  runs++;
 }
 maxError=Math.max(maxError,error);
 assert.ok(error<1e-7,(v.model||v.cat)+" rear axle skates sideways "+error+" m");
 if(v.type==="bus"||v.type==="hgv")assert.ok(1/maxYaw>5.9,"heavy vehicle turns inside its lock");
}
assert.ok(runs>=256);
console.log("PASS",runs,"manual steering runs, 20 and 40 Hz, peak rear-axle slip",maxError,"m");

// Brush the P-4 paint at an angle with only the rear tyre. The narrower
// wheelbase of the old trace missed this on each of these motorcycles.
const crest=E.roads.find(r=>r.crest);
let stripes=0;
for(const index of indices){
 const v=vehicles[index];if(!["moped","motorcycle"].includes(v.type))continue;
 const g=E.fresh(index),w=E.combinationWheels({x:0,y:0,a:0},v);
 const base=w[1].x-w[0].x;
 assert.ok(base>=.685*v.length&&base<=.765*v.length);
 for(const dir of [-1,1]){
  const d=(crest.crest.start+crest.crest.end)*.5;
  const place=gap=>Object.assign(g,E.lane(crest,dir,dir>0?d:crest.len-d,.25+base*.5*Math.sin(.65)+gap),{a:E.direct(crest,dir).a+.65});
  place(.01);assert.equal(E.p4Contact(crest,g,g),false);
  place(-.01);assert.equal(E.p4Contact(crest,g,g),true);
  stripes++;
 }
}
console.log("PASS",stripes,"motorcycle tyre-clearance pairs on finite double lines");

// Trailers previously displayed straight front wheels throughout guided turns.
const r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(e=>!e.oneway).length>=4);
let turns=0;
for(const cat of ["A","B","B+E","C+E","D","D+E","T"])for(const sign of [-1,1]){
 const index=vehicles.findIndex(v=>v.cat===cat);
 const g=Object.assign(E.fresh(index),E.lane(r,1,r.len-22),{v:8,a:r.a});
 E.signal(g,sign);
 let maxLateral=0,maxLock=0,exit=null;
 for(let j=0;j<350;j++){
  const a=g.a;
  E.step(g,{gas:true,right:!j&&sign===1,left:!j&&sign===-1},.025,false);
  maxLateral=Math.max(maxLateral,Math.abs(E.ang(g.a-a))*g.v/.025);
  maxLock=Math.max(maxLock,g.visualSteering*sign);
  assert.ok(!g.off&&!g.done&&!g.trailerState?.blocked);
  if(!g.turnAssist)break;
  exit=g.turnAssist.outRoad;
 }
 assert.ok(exit!==null&&!g.turnAssist&&maxLock>.24&&maxLateral<5,cat+" guided turn");
 assert.equal(E.locate(g.x,g.y,g.a)?.r.id,exit);
 turns++;
}
console.log("PASS",turns,"assisted left/right exits, front rack, trailer clearance and lateral acceleration");

// Exercise the projected wheel mesh as well as simulation state.
const {readFileSync}=await import("node:fs");
const html=readFileSync(new URL("../public/academy/driving-world.html",import.meta.url),"utf8");
const start=html.indexOf("   const wheelMesh="),end=html.indexOf("   const rectangle=",start);
assert.ok(start>0&&end>start);
const wheel=new Function("player","m","g","actor","v","u",
 'const env={},L=8,details=true,quality=2,sc=8,stroke=()=>{},faces=[],face=points=>faces.push(points),towSpin=()=>0;let unsprung=false;'+
 html.slice(start,end)+';wheelMesh(u,v,.42,.1);return faces[0];');
for(const sign of [-1,1])for(const axle of [-2.4,2.4])for(const style of ["bus","heavy","trailer"]){
 const angles=[-1,1].map(v=>{
  const w=wheel(true,{style},{visualSteering:sign,dist:2},null,v,axle);
  return Math.atan2(w[0][1]-w[w.length/2][1],w[0][0]-w[w.length/2][0]);
 });
 if(axle<0||style==="trailer")assert.deepEqual(angles,[0,0]);
 else assert.ok(angles[1]>angles[0]&&angles.every(a=>sign*a>0),"incorrect inner or outer wheel angle");
}
console.log("PASS front axle Ackermann angles, trailing and rear wheels remain straight");
