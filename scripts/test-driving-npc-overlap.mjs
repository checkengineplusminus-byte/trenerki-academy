import assert from "node:assert/strict";
import engine from "../public/academy/driving-world-engine.js";
const E=engine({population:false});
const r=E.roads[3362],d=430;
function setup(side,speed=18){
 const g=E.fresh();
 Object.assign(g,E.lane(r,1,d),{a:r.a+Math.PI*.5,v:0,worldT:1000});
 const n={id:'probe',kind:'car',road:r.id,d:d+side*(2.25+E.vehicle(g.index).width*.5-.05),dir:1,v:speed,wait:0,color:'#ffc020'};
 g.traffic=[n];E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>0);
 return {g,n};
}
// Start only 5 cm into the side of a stopped car, at a perpendicular heading.
// The car must stay on the approach side, even on a long idle tick.
for(const [speed,dt] of [[18,.25],[32,.25],[15,.05],[2,.025]]){
 const {g,n}=setup(-1,speed),start=n.d;
 for(let j=0;j<10;j++)E.advanceWorld(g,dt);
 assert.ok(n.d<=start+1e-5&&n.v===0&&n.braking);
 assert.equal(g.accident.phase,'quiz');
 assert.equal(g.traffic.find(o=>o.id===n.id),n);
 assert.equal(n.color,'#ffc020');
}
{
 const {g,n}=setup(1),start=n.d;
 E.advanceWorld(g,.25);
 assert.ok(n.d>start+1,'A separating contact must stay free to leave');
}
console.log("PASS existing bumper contact in active traffic during first aid, including separation");
{
 const g=E.fresh();Object.assign(g,E.lane(r,1,d),{a:r.a,v:0,worldT:1000});
 g.traffic=[];E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>0);
 const initial=E.accidentVehicles(g),ids=initial.map(o=>o.n.id);
 assert.equal(ids.length,3);assert.equal(new Set(ids).size,3);
 const check=()=>{
  const bodies=E.playerBodies(g);
  for(const {n} of initial){
   assert.equal(g.traffic.find(a=>a.id===n.id),n);
   const b={...E.npcPoint(n),a:E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)};
   assert.ok(!bodies.some(o=>E.npcContact(o,b)),n.id+' intersects an earlier vehicle');
   assert.ok(!n.crashed);bodies.push(b);
  }
 };
 for(let i=0;i<120;i++){check();E.advanceWorld(g,.1);}
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 for(let i=0;i<69;i++){check();E.advanceWorld(g,.1);}
 assert.equal(g.accident,null);check();
 console.log("PASS controller handover preserves three distinct emergency vehicles and avoids interpenetration");
}
{
 const g=E.fresh(),sign=E.signs.find(o=>o.r.id===r.id&&o.dir===1&&o.distance===5000);
 const pole=E.fixedStreetBodies(sign.x,sign.y,10).find(b=>b.x===sign.x&&b.y===sign.y&&b.support==='sign');
 assert.ok(pole);
 for(const [along,side] of [[-1,-1],[-4,2]]){
  const v=E.orientedPoint(sign.x,sign.y,r.a,along,side),p=E.orientedPoint(v.x,v.y,r.a,-5,0);
  Object.assign(g,p,{a:r.a,v:0,worldT:1500,traffic:[]});
  g.accident={phase:'quiz',elapsed:0,arrivalElapsed:0,x:p.x,y:p.y,a:r.a,victim:{...v,a:r.a+1.57,kind:'pedestrian',id:'victim',outfit:4,color:'#3388aa'}};
  for(let k=0;k<=180;k++){
   const t=k*.08;g.accident.arrivalElapsed=Math.min(t,E.ambulanceTiming.ready);
   if(t>E.ambulanceTiming.ready){g.accident.phase='departure';g.accident.elapsed=t-E.ambulanceTiming.ready;}
   const b=E.medicalRescue(g);assert.ok(!b.plan.offScene);
   assert.equal(b.patient.outfit,4);assert.equal(b.patient.color,'#3388aa');
   if(b.visible)assert.ok(!E.npcContact({...b.p,length:6,width:2.1},pole),'ambulance at '+t);
   if(b.showBed)assert.ok(!E.npcContact({...b.bed,length:2.15,width:.7},pole),'stretcher at '+t);
   for(const medic of b.crew)assert.ok(E.pedestrianClearance(medic,pole)>.28,'medic at '+t);
  }
 }
 console.log('PASS ambulance, crew and cot beside a real signpost on A2');
}
