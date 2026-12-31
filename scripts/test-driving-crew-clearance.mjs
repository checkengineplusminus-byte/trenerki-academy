import {strict as assert} from "node:assert";
import engine from "../public/academy/driving-world-engine.js";
const E=engine({population:false}),T=E.ambulanceTiming;
const roads=E.roads.filter(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway);
let poses=0,inside=0,closed=0,clip=0,body=0,bed=0,doorHits=0,peak=0;
for(const boxed of [false,true])for(let i=0;i<36;i++){
 const rd=roads[(i*13)%roads.length],dir=i%2===0?-1:1;
 const g=E.fresh(E.defaultVehicle,false,'city');
 Object.assign(g,E.lane(rd,dir,rd.len*.55),{a:E.direct(rd,dir).a,v:i%3===0?-6:12,worldT:100,t:20,roadQuiz:null,traffic:[]});
 E.restoreTrailer(g,{});
 const pos=E.orientedPoint(g.x,g.y,g.a,Math.sign(g.v)*(E.playerLength(g)/2+.24),Math.cos(i*2)*.52);
 const casualty={...pos,kind:'pedestrian',id:'qa-crew',a:rd.a+i*.71,v:1,walking:true};
 assert(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,null,casualty));
 const previous=new Map();
 const q={...E.orientedPoint(g.x,g.y,g.a,2*Math.sin(i*.73),(i%2?1:-1)*3.35),a:g.a};
 const car={kind:'car',id:'standby-car',dir,road:rd.id,d:20,v:0,crashed:true,crashAt:g.worldT,contactPose:q};
 if(boxed)g.traffic.push(car);
 delete g.accident.ambulance;
 const other={...q,length:E.actorLength(car),width:E.actorWidth(car)};
 for(let j=0;j<=Math.ceil((T.ready+T.leave-T.park)*40);j++){
  const time=T.park+j/40;
  if(time>=T.ready)g.accident.phase='departure';
  g.accident.arrivalElapsed=Math.min(time,T.ready);g.accident.elapsed=Math.max(0,time-T.ready);
  const R=E.medicalRescue(g),c=Math.cos(R.p.a),s=Math.sin(R.p.a);
  if(R.plan.offScene)continue;
  const rel=p=>[(p.x-R.tail.x)*c+(p.y-R.tail.y)*s,(p.y-R.tail.y)*c-(p.x-R.tail.x)*s];
  const [bx,by]=rel(R.bed);
  if(R.showBed&&Math.abs(by)>.02&&bx+1.045*Math.abs(Math.cos(R.bed.a-R.p.a))+.345*Math.abs(Math.sin(R.bed.a-R.p.a))>.02)bed++;
  for(const m of R.crew){
   poses++;
   const [u,v]=rel(m);
   if(u>0)inside++;
   if(u>-.24&&Math.abs(v)<1.30){
    if(Math.abs(v)>.68||u>.05&&m.z<.67)clip++;
    if(Math.abs(u)<.20&&R.doors<.98)closed++;
   }
   for(const sign of [-1,1]){
    const angle=R.doors*(R.plan.narrow?1.82:2.43);
    const door={x:-.015-.4845*Math.sin(angle),y:sign*(.976-.4845*Math.cos(angle)),a:Math.atan2(-sign*Math.cos(angle),-Math.sin(angle)),width:.06,length:.969};
    if(E.pedestrianClearance({x:u,y:v},door)<.24)doorHits++;
   }
   if((boxed?[other,...E.playerBodies(g)]:E.playerBodies(g)).some(b=>E.pedestrianClearance(m,b)<.34))body++;
   if(previous.has(m.id)){const q=previous.get(m.id);peak=Math.max(peak,Math.hypot(q.x-m.x,q.y-m.y));}previous.set(m.id,m);
  }
 }
}
console.log({poses,inside,closed,clip,body,bed,doorHits,peak});
assert(poses>10000&&inside>1000);
assert.equal(clip+closed+body+bed+doorHits,0);
assert(peak<.15,'the crew should not snap across a vehicle corner between frames');
