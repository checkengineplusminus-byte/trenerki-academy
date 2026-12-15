// Render the same authored cars through the original per-vertex projection
// and the shared-position CPU pass, including the physical near plane.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const read=name=>readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const mesh=createRequire(import.meta.url)('../public/academy/driving-authored-mesh.js');
const html=read('driving-world.html'),src=read('driving-authored-renderer.js');
const chase=new Function(html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='))+'return chaseCamera')();
function renderer(code){
 let image;
 const document={createElement:()=>({width:0,height:0,getContext:kind=>kind==='webgl2'?null:{
  createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
  putImageData:data=>{image=data;}
 }})};
 const root={DrivingAuthoredMesh:mesh,skipped:0};
 new Function('document','globalThis',code)(document,root);
 const R=root.DrivingAuthoredRenderer;
 return {root,draw(...args){
  image=null;
  assert.ok(R.draw(...args),R.status.error);
  assert.ok(image&&image.data.some((v,i)=>i%4===3&&v===255),'vehicle is visible '+JSON.stringify([args[1],args[2],args[3],args[4]]));
  return image;
 }};
}
const before=renderer(src.replace(/const points=damage\?\.severity\?null:projectBody\([^;]+;/,'const points=null;')
 .replace('if(!part.wheel&&!part.rigid)p=Mesh.deformBody','if(damage?.severity&&!part.wheel&&!part.rigid)p=Mesh.deformBody'));
const after=renderer(src.replace(/(if\(points&&!triangleMayCover\([^;]+\))continue;/,'$1{root.skipped++;continue;}'));
let views=0,pixels=0;
for(const id of ['training-car','126p']){
 const player=id==='training-car',S=player?mesh.trainingSpec:mesh.models[id].spec;
 const cam=chase(0,0,0,1280,720,1,S,0,false);
 for(const [x,a,mirror,damaged] of [[30,.32,false,false],[9,-1.13,true,false],[3,.14,false,false],[1,.27,false,true],[S.length*.40,0,false,false]]){
  const damage=damaged?{severity:.67,angle:.5,at:20}:null;
  const env={ctx:{drawImage(){}},camera:cam,P:cam.project,oblique:true,pressure:2,dpr:.76,quality:0,mirror,
   yaw:0,ambient:.71,indicators:[1,0],sunlight:{level:.3,hour:17,sunrise:8,sunset:19},weather:{rain:.34},
   g:{dist:views*.41,steering:.27,damage,suspension:{cornerRoll:.032,loadPitch:-.009}},
   materials:{lights:[{x:5,y:4,z:6,power:.87}],probes:[{x:9,y:6,w:15,h:5,height:8,color:'#b98655'}]}};
  if(a===0){
   env.camera={width:400,height:240,eye:{x:0,y:0,z:1},near:.35,viewDepth:x=>x};
   env.P=(x,y,z)=>[200+170*y/x,120+170*(1-z)/x];
  }
  const actor=player?null:{id:views,v:11,d:17,braking:true,steering:-.17,damage};
  const args=[env,x,0,a,{id},S.length,S.width,S.height,'#c3a588',player,actor];
  const expected=before.draw(...args),actual=after.draw(...args);
  assert.equal(actual.width,expected.width);assert.equal(actual.height,expected.height);
  assert.ok(Buffer.from(expected.data).equals(Buffer.from(actual.data)),id+' at '+x+' has a pixel difference');
  views++;pixels+=actual.width*actual.height;
 }
}
assert.ok(after.root.skipped>1000);
console.log('PASS identical CPU projections, tyre contacts, lighting and glazing', {views,pixels,skipped:after.root.skipped});
