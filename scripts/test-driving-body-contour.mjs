// Orthographic ray tests against the actual near and mobile mesh. Verify
// both bowed ends remain sealed, the plate is legible and the glass has a
// curved surface for reflections. No image snapshots or WebGL required.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const M=createRequire(import.meta.url)('../public/academy/driving-authored-mesh.js');
const car=M.buildTrainingCar('traffic'),S=car.spec;
assert.ok(car.triangles<3600,'mobile triangle budget');
assert.deepEqual(car.parts,M.buildTrainingCar('high').parts,'same shell in all views');
const v=car.parts[0].vertices;

function cast(axis,sign) {
 const u=(axis+1)%3,w=(axis+2)%3;
 const triangles=[];
 for(let i=0;i<v.length;i+=21) {
  const a=v[i+u],b=v[i+w],x=v[i+7+u]-a,y=v[i+7+w]-b,
   p=v[i+14+u]-a,q=v[i+14+w]-b,d=x*q-y*p;
  if(Math.abs(d)>1e-10)triangles.push({a,b,x,y,p,q,d,i});
 }
 return (s,t,material=-1)=>{
  let max=-Infinity;
  for(const {a,b,x,y,p,q,d,i} of triangles){
   if(material>=0&&v[i+6]!==material)continue;
   const r=((s-a)*q-(t-b)*p)/d;
   if(r< -1e-6||r>1.000001)continue;
   const h=((t-b)*x-(s-a)*y)/d;
   if(h< -1e-6||r+h>1.000001)continue;
   max=Math.max(max,sign*(v[i+axis]*(1-r-h)+r*v[i+7+axis]+h*v[i+14+axis]));
  }
  return max;
 };
}
let samples=0,letters=0;
const glyphs=M.registrationPart(S,'player').vertices;
for(const side of [-1,1]){
 const distance=cast(0,side);
 // Sample actual cross-sections behind the trim and the lighting units.
 for(const h of [.303,.35,.421,.536,.644,.696,.733]){
  const centre=distance(0,h,0),outboard=distance(.59,h,0);
  if(h<.65)assert.ok(centre-outboard>.010,'fascia must turn away from the centre');
  for(let i=-62;i<=62;i++){
   const z=distance(i*.01,h,0);
   assert.ok(z>=S.length/2-.1&&z<=S.length/2+.001,'missing or protruding bumper');
   assert.ok(Math.abs(z-distance(-i*.01,h,0))<1e-5,'left/right bumper mismatch');
   samples++;
  }
 }
 for(let i=0;i<glyphs.length;i+=21){
  if(glyphs[i]*side<0)continue;
  const y=(glyphs[i+1]+glyphs[i+8]+glyphs[i+15])/3,h=(glyphs[i+2]+glyphs[i+9]+glyphs[i+16])/3;
  assert.ok(distance(y,h)<glyphs[i]*side-.001,'body obscures registration lettering');
  letters++;
 }
}
assert.ok(letters>100);
const top=cast(2,1);
for(const x of [-1.79,-1.55,-1.3,.57,.8,1.02]){
 const z=top(x,0,4);
 for(const y of [-.55,.55]){
  const rise=z-top(x,y,4);
  assert.ok(rise>.016&&rise<.05,'glass should follow the crown');
 }
}
console.log('PASS curved windshields, profiled bumpers and visible lettering',{samples,letters,triangles:car.triangles});
