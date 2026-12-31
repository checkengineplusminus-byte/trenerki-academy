// Every view must show one person, from the last upright pose to the bay.
import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false});
const road=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway);
function scene(speed,kind='pedestrian',block=false){
 const g=E.fresh(E.defaultVehicle,false,'city');
 Object.assign(g,E.lane(road,1,road.len*.55),{a:road.a,v:speed,worldT:100,t:20,roadQuiz:null,traffic:[]});
 E.restoreTrailer(g,{});
 const p=E.orientedPoint(g.x,g.y,g.a,Math.sign(speed)*(E.playerLength(g)/2+.23),.18);
 const victim={...p,kind,id:'test-struck',a:road.a+1.48,v:1.15,walking:true,residentId:'resident-2'};
 if(block)g.traffic.push({id:'another-car',kind:'car',road:road.id,dir:1,d:20,v:0,crashed:true,crashAt:99,
  contactPose:{...E.orientedPoint(p.x,p.y,g.a,4.1,0),a:g.a}});
 const before={x:g.x,y:g.y,a:g.a};
 assert(E.startAccident(g,before,()=>.3,null,victim));
 return {g,v:g.accident.victim,before};
}
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
for(const kind of ['pedestrian','cyclist','motorcyclist'])for(const speed of [5,12,23,-12]){
 const {v,g,before}=scene(speed,kind);
 const {delay,contact}=v.arc,h=.005,mid=(delay+contact)*.5;
 const lift=t=>E.fallMotion(v,t).lift;
 near((lift(mid-h)-2*lift(mid)+lift(mid+h))/h**2,-9.81);
 const start=E.fallMotion(v,0);
 near(start.x,v.fallFromX);near(start.y,v.fallFromY);
 const landed=E.fallMotion(v,v.fallDuration+.01);
 near(landed.x,v.x);near(landed.y,v.y);near(landed.airborne,0);
 const copy=JSON.parse(JSON.stringify(g));
 E.restoreAccidentQuiz(copy);
 assert.deepEqual(E.fallMotion(copy.accident.victim,.42),E.fallMotion(v,.42));
 if(kind==='pedestrian'){
  const pose=E.impactPose(g,g.damage,g.worldT);
  near(pose.x,before.x);near(pose.y,before.y);
  const sign=Math.sign(speed);
  assert(((v.x-start.x)*Math.cos(g.a)+(v.y-start.y)*Math.sin(g.a))*sign>0);
  if(Math.abs(speed)>=12){
   assert(g.damage.motion,'moving car must settle after contact');
   assert(((g.x-before.x)*Math.cos(g.a)+(g.y-before.y)*Math.sin(g.a))*sign>.05);
  }
 }
 for(const fps of [24,60,120]){
  let prev=0;
  for(let i=0;i<=fps*2;i++){
   const m=E.fallMotion(v,i/fps);
   assert(Object.values(m).every(Number.isFinite));
   assert(m.travel>=prev-1e-9&&m.travel<=1.0000001);
   prev=m.travel;
   if(i%fps===0)assert.deepEqual(m,E.fallMotion(v,Math.round(i/fps)));
  }
 }
}
const slow=scene(5).v,fast=scene(23).v,blocked=scene(23,'pedestrian',true).v;
const distance=v=>Math.hypot(v.x-v.fallFromX,v.y-v.fallFromY);
assert(fast.arc.vertical>slow.arc.vertical&&distance(fast)>distance(slow)+1);
assert(distance(blocked)<distance(fast));
console.log('PASS ballistic acceleration, braking distance, blocked path, forward and reverse at 24/60/120 Hz, reload.');
{
 const r=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&E.passZone(r,1,150)),g=E.fresh(E.defaultVehicle);
 Object.assign(g,E.lane(r,1,90),{a:r.a,worldT:100,emergencyNext:1e9});
 const id='injured-cyclist',cyclist={id,kind:'cycle',road:r.id,dir:1,d:150,v:0,crashed:true,crashAt:g.worldT};
 g.traffic=[cyclist];
 const rider=E.fallenRiders(g).find(v=>v.id===id);
 for(let frame=1;frame<=210;frame++){
  E.advanceWorld(g,.1);
  const rescue=E.npcMedicalRescues(g).find(v=>v.patient.id===id);
  const down=E.fallenRiders(g).filter(v=>v.id===id);
  const lifted=!!(rescue?.visible&&rescue.showBed&&rescue.patient.onStretcher>0);
  if(frame>=50&&frame<=156)assert(rescue,'missing crew frame '+frame);
  if(frame<=156)assert.equal(Number(lifted)+(lifted?0:down.length),1);
  if(frame>=50)assert(E.casualtyUnavailable(g,id));
  if(frame<=100){
   near(down[0].x,rider.x);near(down[0].y,rider.y);
   near(down[0].fallElapsed,frame*.1);
  }
  assert.equal(E.fallenTwoWheelers(g).filter(o=>o.n.id===id).length,1);
  if(frame===84||frame===132){
   const saved=JSON.parse(JSON.stringify(g)),restored=Object.assign(E.fresh(E.defaultVehicle),saved);
   E.restoreRecoveryState(restored,saved);
   const view=E.npcMedicalRescues(restored).find(v=>v.patient.id===id);
   near(view.patient.x,rescue.patient.x);near(view.patient.z,rescue.patient.z);
   near(view.bed.y,rescue.bed.y);
  }
  if(frame>=170)assert.equal(down.length,0);
 }
 assert(!E.npcMedicalRescues(g).some(r=>r.patient.id===id));
 assert(!g.accident);
 console.log('PASS continuous NPC rider, single ambulance handoff, attached stretcher, saved scene, no reappearance.');
}
{
 const r=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&E.passZone(r,1,150)),g=E.fresh(E.defaultVehicle);
 Object.assign(g,E.lane(r,1,90),{a:r.a,worldT:100,emergencyNext:1e9});
 const id='crash-driver',car={id,kind:'car',road:r.id,dir:1,d:150,v:0,crashed:true,crashAt:g.worldT};
 g.traffic=[car];
 for(let i=0;i<52;i++)E.advanceWorld(g,.1);
 const wreck=()=>E.npcRecoveryVehicles(g).find(v=>v.n.id===id);
 assert(wreck().n.occupied);
 for(let i=0;i<24;i++)E.advanceWorld(g,.1);
 assert.equal(wreck().n.occupied,false);
 const driver=E.streetWitnesses(g).filter(p=>p.id==='exit-'+id+'--1');
 assert.equal(driver.length,1);
 for(const person of E.streetWitnesses(g).filter(p=>p.id.startsWith('exit-'+id))){
  assert(E.projection(r,person.goal.x,person.goal.y).side>r.width*.5,'use the near shoulder, leave opposing traffic clear');
 }
 const saved=JSON.parse(JSON.stringify(g)),restored=Object.assign(E.fresh(E.defaultVehicle),saved);
 E.restoreRecoveryState(restored,saved);
 assert.equal(E.streetWitnesses(restored).filter(p=>p.id===driver[0].id).length,1);
 console.log('PASS occupied wreck, roadside handover before winching, one driver after reload.');
}
