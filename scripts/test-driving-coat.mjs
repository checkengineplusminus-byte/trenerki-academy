import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const mesh=createRequire(import.meta.url)('../public/academy/driving-authored-mesh.js');
const read=name=>readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const html=read('driving-world.html'),source=read('driving-authored-renderer.js');
const chase=new Function(html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='))+';return chaseCamera;')();
const root={DrivingAuthoredMesh:mesh};
const doc={createElement:()=>({getContext:t=>t==='webgl2'?null:{
 createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
 putImageData(img){root.image=img.data.slice();}
}})};
new Function('document','globalThis',source.replace('root.DrivingAuthoredRenderer.reflectionSample=',
 'root.test={treeProbes,crownCover,skySample,cloudMap};root.DrivingAuthoredRenderer.reflectionSample='))(doc,root);
const R=root.DrivingAuthoredRenderer,{treeProbes,crownCover,cloudMap,skySample}=root.test;
const clouds=cloudMap();
assert.strictEqual(cloudMap(),clouds);
assert.equal(clouds.byteLength,16384);
for(let i=0;i<128;i++){
 const a=skySample(i,127-i),b=skySample(i+.001,127-i+.001);
 assert.ok(a>=0&&a<=1&&Math.abs(a-b)<.003);
}
// Rotating the vehicle below a fixed tree must not rotate the tree.
const tree={x:7,y:0,radius:1.6,height:6},near={w:170,h:175};
const input={crowns:[tree,{...tree,x:4,y:7},{...tree,x:25}]};
for(const a of [0,.83,Math.PI*.5,Math.PI,5.1]){
 const probes=treeProbes(input,near,0,0,a,true);
 assert.deepEqual(probes,treeProbes({crowns:[...input.crowns].reverse()},near,0,0,a,true));
 assert.ok(Math.abs(probes[0]*Math.cos(a)-probes[1]*Math.sin(a)-7)<1e-8);
 const dir=[probes[0],probes[1],probes[2]-1.5],n=Math.hypot(...dir);
 assert.equal(crownCover(probes,[0,0,1.5],...dir.map(x=>x/n)),1);
 assert.equal(crownCover(probes,[0,0,1.5],...dir.map(x=>-x/n)),0);
}
assert.equal(treeProbes({...input,mirror:true},near,0,0,0,true),null);
assert.equal(treeProbes(input,{w:35,h:25},0,0,0,false),null);
assert.equal(treeProbes(input,near,500,0,0,true),null);

function render(id,parameters){
 const S=id==='training-car'?mesh.trainingSpec:mesh.models[id].spec;
 const camera=chase(0,0,0,500,600,4,S,1,true);
 const env={ctx:{drawImage(){}},camera,P:camera.project,oblique:true,quality:1,dpr:1.25,
  yaw:0,weather:{rain:0},ambient:1,sunlight:{level:1,hour:12,sunrise:6,sunset:18},
  g:{dist:.4,worldT:5,steering:0},...parameters};
 root.image=null;
 assert.ok(R.draw(env,0,0,.3,{id},S.length,S.width,S.height,'#b1b9c2',true,null),R.status.error);
 assert.ok(root.image?.some(x=>x));
 return root.image;
}
function compare(lit,other){
 assert.equal(lit.length,other.length);
 let changed=0,brightness=0;
 for(let i=0;i<lit.length;i+=4){
  assert.equal(lit[i+3],other[i+3],'lighting must preserve silhouettes');
  const change=lit[i+1]-other[i+1];
  if(Math.abs(change)>3)changed++;
  brightness+=change;
 }
 assert.ok(changed>80,'material response must cover the vehicle');
 return brightness;
}
for(const id of ['training-car','126p']){
 const lit=render(id,{});
 assert.ok(compare(lit,render(id,{skyVisibility:0}))>0);
 compare(lit,render(id,{weather:{rain:1}}));
 compare(lit,render(id,{snow:.9}));
 compare(lit,render(id,{crowns:[{...tree,x:0,y:1,radius:3}]}));
 assert.deepEqual(lit,render(id,{}),'no time-indexed shimmer or stale exposure');
}
console.log('PASS world-oriented tree probes, shared sky lookup, body shading, glass and wet/snow response');
