// Deterministic driving probe. Read the same public engine as the game. No writes
// to vehicle pose or distance. Only actual throttle, brake, steering and signals.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=new Function(source+';return worldEngine({population:false});')();
const g=E.fresh();
assert.equal(E.vehicle(g.index).cat,'B');
g.turnHelp=false;
g.worldT=Date.parse('2027-01-01T11:00:00Z')/1000;
const start=E.locate(g.x,g.y,g.a);
const plan=E.gpsPlan(start,E.gpsTarget(14000,17000,g.index),g.index);
assert.ok(plan);
const route=[],controls=[],rings=[];
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
for(const leg of plan.legs){
 const r=E.roads[leg.road],q=E.direct(r,leg.dir),ring=!!r.ring;
 const n=Math.ceil(leg.meters/.24);
 for(let i=0;i<=n;i++){
  const p=E.lane(r,q.dir,leg.start+leg.meters*i/n);
  const last=route.at(-1),s=last?last.s+distance(last,p):0;
  route.push({...p,s,q});
 }
 const s=route.at(-1).s,rule=E.rule(r,q.dir);
 if(ring)rings.push(s);
 if(rule==='light'||rule==='stop')controls.push({q,rule,s:s-E.approachStopDistance(r,q.dir)-1.5});
}
// Follow a rounded path at the mouth of the roundabout. Straight-road
// offsets differ from the centre of the one-way ring by half a lane.
for(let i=1;i<route.length;i++){
 if(!!route[i].q.r.ring===!!route[i-1].q.r.ring)continue;
 const corner=route[i].s;
 const before=route[i].q.r.ring?9:11,after=route[i].q.r.ring?11:9;
 const first=route.findIndex(p=>p.s>=corner-before);
 const last=route.findIndex(p=>p.s>=corner+after);
 const start=route[first],end=route[last];
 const x=route[i].q.r.ring?start.x:end.x,y=route[i].q.r.ring?end.y:start.y;
 for(let j=first+1;j<last;j++){
  const t=(route[j].s-start.s)/(end.s-start.s),u=1-t;
  route[j].x=start.x*u*u+2*u*t*x+end.x*t*t;
  route[j].y=start.y*u*u+2*u*t*y+end.y*t*t;
 }
}
assert.ok(route.at(-1).s>5100&&rings.length>=2, 'continuous route through the bypass roundabout');
const dt=.05,samples=[],roads=new Set();
let here=0,urban=0,travelled=0,maxError=0,signalled=false;
function sample(){
 const {x,y,a,v,t,worldT,dist}=g,r=E.locate(x,y,a)?.r;
 samples.push({x,y,a,v,t,worldT,dist,road:r?.id,name:r?.name,urban:!!r?.urban});
}
sample();
for(let tick=0;tick<24000&&g.dist<5050;tick++){
 let closest=Infinity;
 for(let k=here,end=Math.min(route.length,here+35);k<end;k++){
  const d=distance(g,route[k]);
  if(d<closest){here=k;closest=d;}
 }
 const {s,q}=route[here];
 maxError=Math.max(maxError,closest);
 if(closest>4||g.off||g.accident||g.done)throw Error(JSON.stringify({s,closest,off:g.off,done:g.done,accident:!!g.accident,dist:g.dist,x:g.x,y:g.y,a:g.a,v:g.v,events:g.events.slice(-2)}));
 const inRing=s>=rings[0]-21&&s<=rings.at(-1)+14;
 if(!signalled&&s>rings.at(-1)-19){E.signal(g,1);signalled=true;}
 // Pure pursuit with a shorter preview in the roundabout. The binary inputs
 // operate the normal steering rack and follow its measured response.
 const look=inRing?4.1:Math.max(7,g.v*1.21);
 let goal=here;
 while(route[goal].s<s+look)goal++;
 const p=route[goal],error=E.ang(Math.atan2(p.y-g.y,p.x-g.x)-g.a);
 const yaw=Math.min(1.3,.278*g.v,5.55/Math.max(5,g.v));
 const demand=(2*g.v*Math.sin(error)/Math.max(1,distance(g,p)))/Math.max(.08,yaw);
 const delta=demand-(g.steering||0)*.77;
 let target=q.r.urban?12.4:17;
 if(s>rings[0]-47&&s<rings.at(-1)+14)target=4.1;
 for(const stop of controls){
  const gap=stop.s-s;
  if(stop.passed||gap< -1||gap>55)continue;
  if(stop.rule==='light'&&E.light(stop.q.to,g.worldT+Math.max(0,gap/Math.max(g.v,2)),stop.q.r)==='green'&&E.light(stop.q.to,g.worldT,stop.q.r)==='green')continue;
  if(stop.rule==='stop'&&gap<2&&g.v<.05){stop.passed=true;continue;}
  target=Math.min(target,Math.sqrt(Math.max(0,(gap-.5)*6.4)));
 }
 for(const c of E.nearby(g,55)){
  const dx=c.x-g.x,dy=c.y-g.y;
  const d=dx*Math.cos(g.a)+dy*Math.sin(g.a);
  if(d<5||Math.abs(dx*Math.sin(g.a)-dy*Math.cos(g.a))>5||c.r.name!==q.r.name)continue;
  const eta=Math.min(5,d/Math.max(g.v,5));
  if([0,eta,eta+1].some(t=>{const p=E.ped(c,g.worldT+t);return p.crossing||p.entering;}))
   target=Math.min(target,Math.sqrt(Math.max(0,(d-6.1)*6.4)));
 }
 const brake=g.v>target+.14||target<.1;
 const keys={gas:!brake&&g.v<=target,brake,left:delta<-.043,right:delta>.043};
 const before={x:g.x,y:g.y};
 // Disable background motor traffic to replay matching camera positions.
 // Static collisions, crossings, weather, fuel and road rules stay active.
 E.step(g,keys,dt,false);
 const moved=distance(before,g);
 assert.ok(moved<=Math.abs(g.v)*dt+.1);
 travelled+=moved;
 if(q.r.urban)urban+=moved;
 roads.add(q.r.id);
 if(g.dist-samples.at(-1).dist>=2.8)sample();
}
if(g.dist>samples.at(-1).dist)sample();
console.log({dist:g.dist,travelled,urban,roadCount:roads.size,maxError,seconds:g.t,samples:samples.length,events:g.events});
assert.ok(!g.off&&!g.done&&!g.accident);
assert.deepEqual(g.events.map(e=>e.cleanKm),[true,true,true,true,true],"only five clean kilometre awards, no incidents");
assert.equal(g.safeKm,5);assert.equal(g.bank,250);
assert.ok(Math.abs(g.safeMetres-(travelled-5000))<.01);
assert.ok(g.dist>=5000&&urban>900&&Math.abs(g.dist-travelled)<.01);
assert.ok(samples.every((p,i)=>Number.isFinite(p.road)&&(!i||p.dist-samples[i-1].dist<4)));
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(samples));
