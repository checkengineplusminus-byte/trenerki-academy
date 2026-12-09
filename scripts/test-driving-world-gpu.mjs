import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../public/academy/'+p,import.meta.url),'utf8');
const html=read('driving-world.html');
const chase=new Function(html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='))+';return chaseCamera;')();
const root={};new Function('globalThis',read('driving-world-gpu.js'))(root);
const {cameraMatrix,prism}=root.DrivingWorldGPU;
let cases=0;
for(const [w,h] of [[390,700],[1280,760],[844,390]])for(const yaw of [0,.8,1.7,2.8])for(const offset of [0,50000,99900]){
 const c=chase(offset,offset,yaw,w,h,4,{length:4,width:1.8,height:1.5},1,w<900),m=cameraMatrix(c,yaw);
 for(const d of [10,30,100])for(const v of [-5,0,5])for(const z of [0,3,12]){
  const p=[c.eye.x+Math.cos(yaw)*d-Math.sin(yaw)*v,c.eye.y+Math.sin(yaw)*d+Math.cos(yaw)*v,z];
  if(c.viewDepth(...p)<=c.near)continue;
  const q=[p[0]-c.eye.x,p[1]-c.eye.y,p[2]-c.eye.z,1];
  const clip=Array.from({length:4},(_,i)=>q.reduce((s,x,j)=>s+x*m[j*4+i],0));
  const px=(clip[0]/clip[3]+1)*w/2,py=(1-clip[1]/clip[3])*h/2,expected=c.project(...p);
  assert.ok(Math.abs(px-expected[0])<.001&&Math.abs(py-expected[1])<.001,JSON.stringify({px,py,expected}));
  assert.ok(clip[2]>=-clip[3]&&clip[2]<=clip[3]);cases++;
 }
}
for(const roof of [0,2,4]){
 const mesh=prism(12,8,6,roof);assert.equal(mesh.length%21,0);
 for(let i=0;i<mesh.length;i+=7){assert.ok(mesh.slice(i,i+7).every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...mesh.slice(i+3,i+6))-1)<1e-6);}
 assert.equal(mesh.length/21,roof?14:10);
 assert.equal(Math.max(...Array.from({length:mesh.length/7},(_,i)=>mesh[i*7+2])),6+roof);
}
console.log('PASS GPU projection and mesh geometry: '+cases+' cases; no browser/GPU performance claim.');
