'use strict';
const assert=require('node:assert/strict');
require(require('node:fs').existsSync(__dirname+'/flora.js')?'./flora.js':'../public/academy/driving-residents.js');
const {draw,catalog}=globalThis.DriveFlora;
assert.equal(catalog.length,100);
assert.equal(new Set(catalog.map(c=>c.name)).size,100);
const env={t:163.5,month:7,day:16,wind:.48,rain:0,snow:0,night:false,near:0,bend:0,crush:0,detail:true,far:false};
const stats={poses:0,faces:0,vertices:0,counts:[0,0,0],caps:[0,0,0],maxRatio:[0,0,0],flat:0};
function sample(c,opts={},seed=24){
 const cfg={...env,...opts},idx=cfg.far?0:cfg.detail?2:1;
 const out={faces:0,colors:new Set(),top:0,hash:0};
 const point=[Infinity,Infinity,-Infinity,-Infinity];
 draw({type:c.id,seed,x:122,y:-455,a:.36},cfg,{poly(pts,col,k){
  if(!/^#[a-f\d]{6}$/i.test(col))assert.fail('bad '+col+' for '+c.name);
  if(!(k>0&&k<2&&pts.length>=3))assert.fail('bad shade or geometry '+c.name);
  out.faces++;out.colors.add(col);
  let area=0;
  for(let i=0;i<pts.length;i++){
   const [x,y,z]=pts[i];if(!Number.isFinite(x+y+z)||z<0)assert.fail(c.name+' '+JSON.stringify(pts));
   point[0]=Math.min(x,point[0]);point[1]=Math.min(y,point[1]);point[2]=Math.max(x,point[2]);point[3]=Math.max(y,point[3]);
   out.top=Math.max(out.top,z);out.hash=Math.imul(out.hash^Math.round(1e5*(x+y+z)),0x15d);
   if(i>=2){
    const [x0,y0,z0]=pts[0], [x1,y1,z1]=pts[i-1];
    const ux=x-x0,uy=y-y0,uz=z-z0,vx=x1-x0,vy=y1-y0,vz=z1-z0;
    area+=Math.abs(ux*vy-uy*vx)+Math.abs(uz*vy-uy*vz)+Math.abs(uz*vx-ux*vz);
   }
   stats.vertices++;
  }
  if(area<1e-11)stats.flat++;
 }});
 const n=out.faces;assert(n>0&&n<=[14,45,160][idx]);
 stats.poses++;stats.faces+=n;stats.counts[idx]=Math.max(stats.counts[idx],n);
 if(n===[14,45,160][idx])stats.caps[idx]++;
 if(!cfg.crush&&!cfg.bend&&!cfg.near){
  for(const [i,v] of [(point[2]-point[0])/c.length,(point[3]-point[1])/c.width,out.top/c.height].entries())stats.maxRatio[i]=Math.max(stats.maxRatio[i],v);
 }
 return out;
}
let flowering=0,fruit=0,snow=0,faded=0;
const missed=[];
for(let i=0;i<100;i++){
 const c=catalog[i];assert(c.id===i+1&&c.name.length>2&&c.height>0&&c.length>0&&c.width>0);
 const month=c.first;
 const a=sample(c,{month});
 assert.deepEqual(a,sample(c,{month}));
 const b=sample(c,{month,t:163.91});
 assert.notEqual(a.hash,b.hash,c.name+' wind');
 const d=sample(c,{month,crush:1,bend:.72});
 assert(d.top<a.top*.67,c.name+' crush');
 assert.notEqual(a.hash,sample(c,{month,near:1}).hash,c.name+' passing');
 assert(a.top>sample(c,{month,rain:1}).top,c.name+' rain');
 assert.notEqual(a.hash,sample(c,{month},42611).hash,c.name+' seed');
 if(c.colors.some(col=>a.colors.has(col)))flowering++;else missed.push([c.name,'bloom']);
 if(c.fruit){if(sample(c,{month:c.to,day:4}).colors.has(c.fruit))fruit++;else missed.push([c.name,'fruit']);}
 if(sample(c,{month:1,snow:1}).colors.has('#eef5f8'))snow++;else missed.push([c.name,'snow']);
 const after=sample(c,{month:c.last,day:30});
 if(!c.colors.some(col=>after.colors.has(col)))faded++;
 for(let m=1;m<=12;m++)for(let view=0;view<3;view++)for(const seed of [0,16041,3345233]){
  const x=sample(c,{month:m,wind:.18,rain:m===7?.81:0,snow:m===1?.99:0,far:view===0,detail:view===2},seed);
  if(x.top>c.height*1.74)missed.push([c.name,m,'high',x.top/c.height]);
 }
}
assert.equal(flowering,100);assert.equal(fruit,36);assert.equal(faded,100);assert.equal(snow,100);
assert.equal(stats.flat,0);assert.equal(missed.length,0);
assert(stats.maxRatio.every(value=>value<1.6));
assert.equal(stats.poses,11736);
console.log(stats,{flowering,fruit,allFruit:catalog.filter(c=>c.fruit).length,snow,faded},missed.slice(0,50));
