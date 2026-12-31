// Exercise the actual moving models in their least detailed mirror LOD.
// Wheel trim may not span the opening, even if both ends are on a panel.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const M=createRequire(import.meta.url)('../public/academy/driving-authored-mesh.js');
const models=[...Object.values(M.models),{spec:M.trainingSpec,build:M.buildTrainingCar}];
let cases=0,contacts=0;
for(const {spec:S,build} of models){
 const training=S===M.trainingSpec;
 for(const detail of training||S.trackOnly?['traffic','low','high']:['traffic']){
  const model=build(detail),body=model.parts[0].vertices;
  const wheels=model.parts.filter(p=>p.wheel);
  assert.equal(wheels.length,S.trackOnly?8:4);
  for(const w of wheels){
   const v=w.vertices;
   let low=Infinity,high=-Infinity;
   const depths=new Set();
   for(let i=0;i<v.length;i+=7){
    const r=v[i+2]+w.center[2];
    low=Math.min(low,r);high=Math.max(high,r);
    if((v[i+6]===2||v[i+6]===3)&&v[i+1]*w.wheel.side>0)depths.add(v[i+1]);
   }
   if(S.trackOnly){
    assert.ok(w.wheel.rail);
    assert.ok(Math.abs(2*Math.abs(w.center[1])-S.railGauge)<1e-6);
    continue;
   }
   contacts++;
   assert.ok(Math.abs(low)<1e-6&&Math.abs(high-2*S.tireRadius)<1e-6,S.id+' road contact');
   assert.ok(depths.size>=2,S.id+' recessed wheel dish');
   // Project every metal and rubber trim edge onto the wheel plane.
   // Only the portion outside the outer tyre sidewall can hide a tyre.
   const out=Math.abs(w.center[1])+S.tireWidth*.50,r=S.tireRadius;
   for(let i=0;i<body.length;i+=21){
    if(body[i+6]!==2&&body[i+6]!==3&&body[i+6]!==5)continue;
    for(let k=0;k<3;k++){
     const a=i+k*7,b=i+((k+1)%3)*7;
     if(Math.max(body[a+1]*w.wheel.side,body[b+1]*w.wheel.side)<=out)continue;
     const dx=body[b]-body[a],dz=body[b+2]-body[a+2],x=body[a]-w.center[0],z=body[a+2]-r;
     const t=Math.min(1,Math.max(0,-(x*dx+z*dz)/(dx*dx+dz*dz||1)));
     const y=body[a+1]+(body[b+1]-body[a+1])*t;
     if(y*w.wheel.side>out)assert.ok(Math.hypot(x+t*dx,z+t*dz)>r*.94,S.id+' trim across tyre at '+w.center);
    }
   }
  }
  if(training){
   const corners=new Set();
   for(let i=0;i<body.length;i+=7)if(body[i+6]===8){
    const x=body[i],y=body[i+1],d=Math.max(0,S.length/2-Math.abs(x));
    // The leading flanks start at 70 and 72 cm half-width. Allow
    // for their curved taper and the few millimetres of lens depth.
    const width=x>0?.70+.94*d:.72+1.68*d;
    assert.ok(Math.abs(y)<width+.008,'indicator outside the corner '+x+','+y);
    if(d>.07)corners.add(Math.sign(x)*2+Math.sign(y));
   }
   assert.equal(corners.size,4);
  }
  cases++;
 }
}
console.log('PASS',cases,'authored meshes,',contacts,'tyre contacts, trim clearance and wraparound turn lenses');
