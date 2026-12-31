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
