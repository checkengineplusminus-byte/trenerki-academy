import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false}),vehicles=E.R.vehicles;
const road=E.roads.find(r=>!r.urban&&!r.oneway&&!r.feature.parking&&r.len>1600&&r.width>8);
const ctx=(index=E.defaultVehicle)=>{
 const g=E.fresh(index,false,'city');
 Object.assign(g,E.lane(road,1,280),{a:road.a,worldT:20,t:20,roadQuiz:null,traffic:[],turnHelp:false,emergencyNext:1e10});
 E.restoreTrailer(g,{});return g;
};
let citizen;
E.registerStreetActors(()=>citizen?[citizen]:[]);
const person=(p,a)=>({...p,id:'crew-corner',a,v:0,walking:false,role:'service'});
const prior=(g,forward,lateral)=>{
 const v=E.vehicle(g.index);
 return {...E.orientedPoint(g.x,g.y,g.a,forward,lateral),a:g.a,length:v.length,width:v.width,trailerState:g.trailerState,dt:.025};
};
const contact=(g,prev)=>E.playerContacts(g,[],g,prev).find(c=>c.id===citizen.id);
const motorcycle=vehicles.findIndex(v=>v.type==='motorcycle');
const moped=vehicles.findIndex(v=>v.type==='moped');
const trailer=vehicles.findIndex(v=>v.cat==='B+E');
let count=0;
for(const index of [E.defaultVehicle,motorcycle,moped,trailer]){
 for(const rotation of [0,.8,-2.8])for(let i=0;i<8;i++){
  const g=ctx(index);g.a+=rotation;E.restoreTrailer(g,{});
  const dir=i*Math.PI/4,u=Math.cos(dir),v=Math.sin(dir);
  const b=E.playerBodies(g).at(index===trailer&&u<-.5?-1:0);
  const pos=E.orientedPoint(b.x,b.y,b.a,Math.round(u)*b.length/2+u*.17,Math.round(v)*b.width/2+v*.17);
  citizen=person(pos,g.a+.25);
  const before=prior(g,-u*.6,-v*.6);
  const c=contact(g,before);
  assert.ok(c?.t>0&&c.t<1,[index,rotation,i,c?.t].join(','));
  g.v=u<-.5?-3:8;
  E.startAccident(g,before,()=>.3,null,c.victim);
  const a=g.accident,target=a.victim;
  assert.ok(a.contact&&a.impact&&target.id===citizen.id);
  if(b.part==='trailer')assert.ok(a.contact.trailer);
  assert.ok((target.x-pos.x)*Math.cos(g.a+dir)+(target.y-pos.y)*Math.sin(g.a+dir)>.42,'deflection follows the contacted panel');
  assert.ok(E.playerBodies(g).every(o=>E.pedestrianClearance(target,o)>.8));
  if(index===motorcycle||index===moped)assert.ok(E.fallenPlayerBike(g)&&E.fallenRiders(g).length===2);
  const copy=JSON.parse(JSON.stringify(g));E.restoreAccidentQuiz(copy);
  assert.deepEqual(copy.accident.victim,target);
  assert.equal(contact(g),undefined,'the injured actor cannot collide twice');
  count++;
 }
}
console.log('PASS',count,'front, rear, flanks and corners including a trailer, motorcycle and moped');
for(const index of [E.defaultVehicle,motorcycle])for(const side of [-1,1]){
 // Fast vehicle passes a shoulder near its front corner. Neither endpoint
 // overlaps the actor. Shift that actor away and the same pass is clear.
 const g=ctx(index),v=E.vehicle(index),a=v.length/2+.245,b=v.width/2+.245;
 const start=prior(g,-.8,-.8*side);
 citizen=person(E.orientedPoint(g.x,g.y,g.a,a-.48,side*(-b-.30)),g.a);
 assert.ok(!contact(g));assert.ok(!contact({...g,...start}));
 const c=contact(g,start);
 assert.ok(c?.t>0&&c.t<1);
 citizen=person(E.orientedPoint(citizen.x,citizen.y,g.a,0,-side),g.a);
 assert.ok(!contact(g,start));
}
// Driving input through the real traffic step at both physics cadences.
for(const index of [E.defaultVehicle,motorcycle])for(const reverse of [false,true])for(const dt of [.025,.05]){
 const g=ctx(index),d=reverse?-1:1;
 citizen=person(E.orientedPoint(g.x,g.y,g.a,d*(E.playerLength(g)/2+.8),0),g.a);
 for(let i=0;i<150&&!g.accident;i++)E.step(g,{gas:!reverse,reverse},dt,true,true);
 assert.equal(g.accident?.victim?.id,citizen.id,[index,d,dt]);
 assert.ok(Math.cos(g.accident.contact.angle)*d>.95);
 assert.equal(g.v,0);
}
citizen=null;
for(const sign of [-1,1]){
 const bike={id:'m',x:0,y:0,a:0,v:0,kind:'motorcyclist',damage:{at:20,angle:sign*Math.PI/2,severity:.6,deltaKmh:53}};
 const hit=E.makeTwoWheelFall(bike,[],20);
 assert.ok(hit.machine.y*sign<-.6&&Math.abs(hit.machine.x)<.001,'broadside impulse moves a stationary bike');
 assert.ok(Math.hypot(hit.x-hit.machine.x,hit.y-hit.machine.y)>1.1);
}
const source=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
const frame=new Function('const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));'+source.slice(source.indexOf('function chassisMatrix('),source.indexOf('function projection('))+';return contactFrame;')();
const matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const sample=(t,angle)=>{
 const q={matrix};frame(q,{at:0,deltaKmh:50,severity:.86,angle},null,t);return q;
};
assert.ok(sample(0,0).compression.severity<sample(.045,0).compression.severity);
assert.ok(sample(.045,0).compression.severity<.86);
assert.ok(sample(.085,0).sprung[2]<0&&sample(.085,Math.PI).sprung[2]>0);
assert.ok(sample(.085,Math.PI/2).sprung[6]<0&&sample(.085,-Math.PI/2).sprung[6]>0);
assert.equal(sample(1.5,0).sprung,undefined);
console.log('PASS true between-frame contacts, low speed forward/reverse, lateral bike impulse, deformation and chassis unloading');
