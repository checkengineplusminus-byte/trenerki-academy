// Every crown edge at the front and back of the learner car must have
// two adjoining paint faces, including the centre above the number plate.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const M=createRequire(import.meta.url)('../public/academy/driving-authored-mesh.js');
const model=M.buildTrainingCar('traffic'),S=model.spec,body=model.parts[0].vertices;
let joins=0;
for(const end of [-1,1]){
 const x=S.length*.5*end,minimum=end===1?.751:.793;
 const edges=new Map();
 for(let i=0;i<body.length;i+=21){
  if(body[i+6]!==0)continue;
  for(let j=0;j<3;j++){
   const a=i+j*7,b=i+((j+1)%3)*7;
   if(Math.abs(body[a]-x)>1e-5||Math.abs(body[b]-x)>1e-5||
      Math.min(body[a+2],body[b+2])<minimum||Math.abs(body[a+1]-body[b+1])<.025)continue;
   const key=[a,b].map(k=>body[k+1].toFixed(5)+','+body[k+2].toFixed(5)).sort().join('|');
   edges.set(key,(edges.get(key)||0)+1);
  }
 }
 assert.ok(edges.size>=4,'transverse crown follows the curved deck');
 for(const [key,count] of edges){
  assert.equal(count,2,'open joint at '+x+' m, edge '+key);
  joins++;
 }
}
for(const wheel of model.parts.filter(part=>part.wheel)){
 const [axle,y,r]=wheel.center;
 const limits=[Infinity,Infinity];
 for(let i=0;i<body.length;i+=7){
  if(body[i+6]!==0||body[i+1]*Math.sign(y)<Math.abs(y)||Math.abs(body[i]-axle)>.4)continue;
  const side=body[i]<axle?0:1;
  limits[side]=Math.min(limits[side],Math.hypot(body[i]-axle,body[i+2]-r)-r);
 }
 for(const gap of limits)assert.ok(gap>.035&&gap<.055,'tyre clearance in metres '+gap);
 assert.ok(Math.abs(limits[0]-limits[1])<.0001,'symmetric fore/aft clearance');
}
console.log('PASS',joins,'closed learner car crown joints and four centred wheel arches');
