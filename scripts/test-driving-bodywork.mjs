// Check the actual mobile software rasterizer with the glass, wheels, plate,
// lights and occupants isolated from the paint measurements.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url),M=require('../public/academy/driving-authored-mesh.js');
const renderer=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
let raster;
const doc={createElement(){return {width:1,height:1,getContext(k){return k==='webgl2'?null:{
 createImageData(width,height){return {width,height,data:new Uint8ClampedArray(4*width*height)};},
 putImageData(img){raster=img.data.slice();}
};}};}};
const models={};
for(const vehicle of [M.buildTrainingCar('low'),M.models['126p'].build('traffic'),M.models['125p'].build('traffic')]){
 const {spec,parts}=vehicle,V=parts[0].vertices;
 for(const [label,material] of [['paint',0],['glass',4]]){
  const vertices=[],shared=new Map();let paired=0;
  for(let i=0;i<V.length;i+=21)if(V[i+6]===material){
   vertices.push(...V.subarray(i,i+21));
   for(let j=i;j<i+21;j+=7){
    const key=V.subarray(j,j+3).join(','),normal=V.subarray(j+3,j+6);
    assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-5);
    if(shared.get(key)===normal.join(','))paired++;
    shared.set(key,normal.join(','));
   }
  }
  assert.ok(paired>10,spec.id+' continuous '+label+' normals');
  const id=spec.id+'-'+label;
  const part={...parts[0],vertices:new Float32Array(vertices),triangles:vertices.length/21};
  models[id]={spec,build:()=>({spec,parts:[part]})};
 }
}
const root={DrivingAuthoredMesh:{...M,models,registrationPart:S=>({center:[0,0,0],vertices:new Float32Array(0)})}};
new Function('globalThis','document',renderer)(root,doc);
const R=root.DrivingAuthoredRenderer;
function image(id,{probes=[],lights=[],cloud=0,day=1,eyeZ=4,player=true}={}){
 const S=models[id].spec,yaw=.78,c=Math.cos(yaw),s=Math.sin(yaw),scale=198/S.length;
 const P=(x,y,z)=>[155+scale*(-s*x+c*y),169-scale*((c*x+s*y)*.36+z)];
 const camera={width:310,height:245,eye:{x:-10*c,y:-10*s,z:eyeZ},scaleAt:()=>scale,tilt:.36,project:P};
 const env={ctx:{drawImage(){}},pressure:2,dpr:.85,quality:0,oblique:true,camera,P,yaw,
  ambient:.45+.55*day,weather:{cloud},sunlight:{level:day},materials:{probes,lights,sampleStamp:JSON.stringify(probes)}};
 raster=null;
 assert.ok(R.draw(env,0,0,0,{id},S.length,S.width,S.height,'#506878',player,null),R.status.error);
 assert.ok(raster?.length>0);
 return raster;
}
function changes(a,b){
 let moved=0,pixels=0;
 assert.equal(a.length,b.length);
 for(let i=0;i<a.length;i+=4){
  assert.equal(a[i+3],b[i+3],'lighting must not change the silhouette');
  if(!a[i+3])continue;
  pixels++;
  if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>8)moved++;
 }
 assert.ok(pixels>200);return moved;
}
const probes=[{x:4,y:-12,w:8,h:24,height:11,color:'#dc8365'},{x:-12,y:5,w:24,h:7,height:15,color:'#869bac'}];
const lights=[{x:3,y:2,z:7,power:1},{x:-4,y:-2,z:8,power:.8}];
for(const id of Object.keys(models)){
 const plain=image(id);
 const wall=changes(plain,image(id,{probes}));
 const traffic=changes(image(id,{player:false}),image(id,{player:false,probes}));
 const sky=changes(plain,image(id,{cloud:.95}));
 const view=changes(plain,image(id,{eyeZ:2}));
 const night=changes(image(id,{day:0}),image(id,{day:0,lights}));
 const result={id,wall,traffic,sky,view,night};
 assert.ok(Math.min(wall,traffic,sky,view,night)>10,JSON.stringify(result));
 console.log('PASS compact bodywork',JSON.stringify(result));
}
