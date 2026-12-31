'use strict';
const assert=require("node:assert/strict");
if(!globalThis.DriveStreet) require('../public/academy/driving-residents.js');
const {catalog,draw}=globalThis.DriveStreet;
assert.equal(catalog.length,50);
assert.deepEqual(catalog.map(d=>d.id),[...Array.from({length:40},(_,i)=>i+1),...Array.from({length:10},(_,i)=>91+i)]);
function model(d,level,seed,overrides={}){
 const detail=level===2,far=level===0;
 const env={t:53.14,minute:173,month:6,night:seed%2>0,rain:seed%2>0?.86:0,snow:seed%3===2?.73:0,wind:.72,near:.21,hit:seed%4===0?1:0,wear:seed/10,far,detail,speed:134,...overrides};
 const stats={faces:0,vertices:0,ext:[0,0,0],bottom:1e6,colors:new Set(),hash:0};
 const color=c=>{assert.match(c,/^#[a-f0-9]{6}$/i);stats.colors.add(c);stats.hash+=parseInt(c.slice(1),16);};
 function vertex(point){
  assert.equal(point.length,3);stats.vertices++;
  for(let i=0;i<3;i++){assert(Number.isFinite(point[i]),d.name);stats.ext[i]=Math.max(stats.ext[i],Math.abs(point[i]));stats.hash+=point[i]*(stats.vertices+2+i);}
  stats.bottom=Math.min(stats.bottom,point[2]);
 }
 function poly(points,c,k=1){
  assert(points.length>=3);for(const p of points)vertex(p);
  assert(Number.isFinite(k));color(c);stats.faces++;
 }
 const api={poly,quad:(a,b,c,d,color)=>poly([a,b,c,d],color),
  rod:(a,b,r,c)=>{vertex(a);vertex(b);assert(r>0);color(c);stats.faces+=detail&&r>.035?9:6;},
  box:(x,y,z,l,w,h,c,a=0)=>{
   assert([l,w,h].every(v=>Number.isFinite(v)&&v>0),d.name);
   const u=(Math.abs(Math.cos(a))*l+Math.abs(Math.sin(a))*w)/2,v=(Math.abs(Math.sin(a))*l+Math.abs(Math.cos(a))*w)/2;
   vertex([x-u,y-v,z-h/2]);vertex([x+u,y+v,z+h/2]);color(c);stats.faces+=6;
  },
  ball:(x,y,z,l,w,h,c)=>{
   assert([l,w,h].every(v=>Number.isFinite(v)&&v>0));
   vertex([x-l,y-w,z-h]);vertex([x+l,y+w,z+h]);color(c);stats.faces+=detail?18:12;
  }
 };
 draw({type:d.id,seed},env,api);
 assert(stats.faces>=2,'empty '+d.name);
 assert(stats.bottom>=-.015,d.name+' penetrates ground '+stats.bottom);
 return stats;
}
let runs=0;
for(let level=0;level<3;level++){
 let budget=0,max=0;const worst=new Map();
 for(const d of catalog){
  let cost=0,warnings=new Set();
  for(let s=0;s<=10;s++){
   const a=model(d,level,s);
   runs++;cost=Math.max(cost,a.faces);
   if(a.ext[0]>d.length/2+.17||a.ext[1]>d.width/2+.17||a.ext[2]>d.height+.38||a.bottom>.11)warnings.add([...a.ext,a.bottom].map(n=>Number(n.toFixed(2))).join(','));
   if(s===8)assert.deepEqual(a,model(d,level,s));
  }
  assert.equal(warnings.size,0,d.name+' exceeds bounds '+[...warnings]);
  worst.set(d.id,cost);budget+=cost;max=Math.max(max,cost);
 }
 assert(max<=[23,65,230][level]);console.log(level,'average',budget/catalog.length,'max',max,[...worst].sort((a,b)=>b[1]-a[1]).slice(0,7));
}
for(const [id,opt] of [[7,{month:2}],[7,{t:42.01}],[11,{night:true}],[12,{night:true}],[9,{minute:1260}],[25,{signal:"red"}],[29,{speed:44}],[4,{wear:1}],[34,{wear:1}],[1,{rain:1}],[100,{snow:1}]]){
 const d=catalog.find(d=>d.id===id);assert.notEqual(model(d,2,0,opt).hash,model(d,2,0).hash,d.name);
}
for(const id of [25,93]){
 const d=catalog.find(d=>d.id===id);
 for(const level of [0,1,2]){
  const red=model(d,level,0,{signal:'red'}).colors;
  const green=model(d,level,0,{signal:'green'}).colors;
  assert(red.has('#ff4533')&&!red.has('#5ee587')&&green.has('#5ee587')&&!green.has('#ff4533'));
 }
}
console.log('PASS',runs,'street object poses');
