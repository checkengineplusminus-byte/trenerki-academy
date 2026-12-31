import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),B=E.defaultVehicle,dt=.025;
// Sample the real atlas by angle, keeping dry and reduced-grip runs. No
// steering or braking input, no projected positions or synthetic roads.
const groups=[];
for(const r of E.roads)for(const dir of r.oneway?[1]:[1,-1]){
 const q=E.direct(r,dir),b=E.bendContinuation(q);
 if(!b||Math.min(r.len,b.r.len)<85||r.feature.raceTrack||!E.gpsAllowed(b.r,b.dir,B)||!E.gpsAllowed(r,dir,B))continue;
 const angle=Math.abs(E.ang(b.a-q.a));
 if(angle<.19||angle>1.6)continue;
 (groups[Math.floor(angle*5)]??=[]).push({r,b,dir,q,angle});
}
let runs=0;
for(const group of groups.filter(Boolean))for(let i=0;i<Math.min(10,group.length);i++){
 const {r,b,dir,q,angle}=group[Math.floor(group.length*i/10)];
 const g=E.fresh(B),grip=i%2?.72:1;
 Object.assign(g,E.lane(r,dir,r.len-65),{a:q.a,v:15,weather:{grip},worldT:100});
 let slowing=false,assisted=false,finished=false;
 for(let j=0;j<900;j++){
  const {x,y,a,v}=g;
  E.step(g,{gas:true},dt,false);
  assert.ok(!g.off&&!g.done,'left road '+r.id);
  assert.ok(Math.hypot(g.x-x,g.y-y)<=g.v*dt+1e-7);
  assert.ok(Math.abs(E.ang(g.a-a))*g.v/dt<6*grip);
  assert.ok(v-g.v<dt*6);
  if(g.bendAssist?.radius){
   assisted=true;
   if(g.bendAssist.progress<0&&v>g.v&&g.braking)slowing=true;
  }
  const loc=E.locate(g.x,g.y,g.a);
  if(loc?.r===b.r&&(b.dir===1?loc.u:b.r.len-loc.u)>25){
   assert.ok(Math.abs(loc.side*b.dir-b.r.width*.25)<.25);
   finished=true;break;
  }
 }
 assert.ok(assisted&&finished&&(!(angle>.6)||slowing),'curve '+r.id);
 runs++;
}
assert.ok(runs>=64);
console.log('PASS',runs,'natural bends at 54 km/h entry with and without rain, no coordinate snaps');

// A tiny lane adjustment should not select a turn. A signalled turn
// aligns the heading progressively, even when entering at a slight angle.
const r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(e=>!e.oneway).length>=4);
for(const dir of [-1,1]){
 const g=E.fresh(B),input={gas:true,right:dir>0,left:dir<0};
 Object.assign(g,E.lane(r,1,r.len-22),{v:13.8,a:r.a});
 E.step(g,{...input,touchSteerStart:true},dt,false);
 assert.ok(!g.turnAssist&&dir*E.ang(g.a-r.a)>0);
 E.signal(g,dir);
 const a=g.a=r.a+dir*.1;
 E.step(g,input,dt,false);
 assert.ok(g.turnAssist&&Math.abs(E.ang(g.a-a))<.012);
 E.step(g,{gas:true,left:dir>0,right:dir<0},dt,false);
 assert.ok(!g.turnAssist&&dir*E.ang(g.a-a)<0);
}
console.log('PASS deliberate junction capture, bounded entry and manual cancellation');

const straight=E.roads.find(r=>r.len>1200&&!r.oneway&&!r.ramp&&!r.feature.closed&&r.width>=9);
function moto(cat,speed,grip=1){
 const g=E.fresh(E.R.vehicles.findIndex(v=>v.cat===cat));
 return Object.assign(g,E.lane(straight,1,300),{v:speed,a:straight.a,turnHelp:false,weather:{grip}});
}
const acceleration=['AM','A1','A2','A'].map(cat=>{
 const g=moto(cat,2);
 for(let i=0;i<60;i++)E.step(g,{gas:true},dt,false);
 return g.v;
});
assert.ok(acceleration.every((speed,i)=>i===0||speed>acceleration[i-1]));
for(const cat of ['AM','A1','A2','A'])for(const dir of [-1,1]){
 const g=moto(cat,10),input={gas:true,left:dir<0,right:dir>0};
 for(let i=0;i<6;i++)E.step(g,input,dt,false);
 assert.ok(dir*g.bikeBank>0&&dir*g.bikeCounter<0&&g.suspension.forkPitch>0);
 assert.equal(g.suspension.loadPitch,0);
 for(let i=0;i<12;i++)E.step(g,{brake:true},dt,false);
 assert.ok(g.suspension.forkPitch<-.025);
 for(let i=0;i<75;i++)E.step(g,{brake:true},dt,false);
 assert.ok(g.v===0&&Math.abs(g.bikeBank)<.006&&g.bikeCounter===0);
}
console.log('PASS class-specific drive, transient countersteer, fork dive and return to balance');

// Pressure at the nose, suction at the tail. Isolate the other lane's
// longitudinal motion so that only the motorcycle is under player control.
for(const side of [-1,1])for(const kind of ['bus','freight','car','stopped','distant']){
 const g=moto('A',12),truck={id:'passing',kind:kind==='freight'?'freight':kind==='car'?'car':'bus',
  road:straight.id,dir:-1,d:straight.len-317,v:kind==='stopped'?0:14,
  lateral:-straight.width*.25-side*(kind==='distant'?9:3.55)};
 g.traffic=[truck];
 let pressure=0,suction=0;
 for(let i=0;i<100;i++){
  g.v=12;truck.d+=truck.v*dt;
  E.step(g,{gas:true},dt,false);
  pressure=Math.max(pressure,-side*g.bikeBank);suction=Math.max(suction,side*g.bikeBank);
  assert.ok(Math.abs(g.bikeBank)<.07&&!g.accident);
 }
 if(kind==='bus'||kind==='freight')assert.ok(pressure>.009&&suction>.005);
 else assert.equal(pressure+suction,0);
 assert.ok(Math.abs(g.bikeBank)<.001&&Math.abs(E.ang(g.a-straight.a))<1e-6);
}
const crossing=E.tramCrossings[0],railRoad=E.roads[crossing.road];
for(const dir of [-1,1])for(const grip of [1,.72]){
 const g=moto('A',11,grip),a=E.direct(railRoad,dir).a;
 const d=dir===1?crossing.u:railRoad.len-crossing.u;
 Object.assign(g,E.lane(railRoad,dir,d-5),{a});
 let kicks=0,slip=0;
 for(let i=0;i<44;i++){
  const previous={x:g.x,y:g.y,a:g.a};
  Object.assign(g,E.lane(railRoad,dir,d-5+(i+1)*.275));
  const last=g.suspension?.railKick||0;
  E.surfaceTick(g,previous,dt,{r:railRoad,u:E.projection(railRoad,g.x,g.y).u});
  if((g.suspension.railKick||0)>last)kicks++;
  slip=Math.max(slip,g.suspension.railWet||0);
 }
 assert.ok(kicks>=4&&kicks<=8&&slip<=.12&&(grip===1?slip===0:slip>0));
 assert.ok(g.suspension.railKick<.001&&g.a===a);
}
console.log('PASS passing bus and lorry wakes on either side, isolated rail contacts in both directions and wet-grip recovery');
