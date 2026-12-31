import assert from 'node:assert/strict';
import fs from 'node:fs';
import engine from '../public/academy/driving-world-engine.js';

const E=engine({population:false});
const read=name=>fs.readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const html=read('driving-world.html'),assets={};
new Function('globalThis',read('driving-authored-mesh.js'))(assets);
const part=(start,end)=>{
 const a=html.indexOf(start),b=html.indexOf(end,a);
 assert.ok(a>=0&&b>a);
 return html.slice(a,b);
};
const source=part(' function citizenHash(',' function uniqueCitizens(')+part(' function citizenMesh(',' function estateBenchMesh(')+part('  function bicycleMotion(',' function previewVehicle(');
const {renderVehicleMesh,citizenProjectedFaces,citizenRaster}=new Function('E','globalThis',source+';return {renderVehicleMesh,citizenProjectedFaces,citizenRaster}')(E,assets);
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,a+' differs from '+b);
function fixture(heavy=false,flip=false,model='126p'){
 const v=heavy?{length:8.2,width:2.45}:E.classicProfile(model);
 const wreck={...v,id:'rig-test',kind:heavy?'bus':'car',model:heavy?undefined:model,x:14000,y:22000,a:flip?Math.PI:0,frontExtent:v.length/2};
 const plan={x:wreck.x+8.1+wreck.frontExtent,y:wreck.y,a:0,reverse:0,flip,road:0,dir:1};
 return {wreck,heavy,plan,departed:0};
}
const view=(scene,elapsed,unload=0)=>E.npcRecoveryVehicles({npcRecovery:[{...scene,elapsed,unload}]});
for(const heavy of [false,true])for(const flip of [false,true]){
 const scene=fixture(heavy,flip),{wreck}=scene;
 const rigAt=t=>view(scene,t)[1].n;
 assert.equal(rigAt(3).winch,null);
 assert.equal(rigAt(5).rig.connected,false);
 assert.equal(rigAt(6).rig.connected,true);
 assert.equal(rigAt(13).rig.lock,0);
 assert.equal(rigAt(17).rig.lock,1);
 assert.equal(rigAt(17).ramp,0);
 const loaded=view(scene,17)[0].p;
 const before=view(scene,17,.9);
 near(loaded.x,before[0].p.x);near(loaded.y,before[0].p.y);
 if(!heavy)near(loaded.z,before[0].p.z);
 assert.equal(view(scene,17,1)[1].n.rig.lock,0);
 assert.equal(view(scene,17,8)[1].n.ramp,0);
 let prev=null;
 for(let frame=0;frame<=420;frame++){
  const t=frame*.05+4,yard=Math.max(0,t-17),[car,tow]=view(scene,Math.min(17,t),yard);
  const {p}=car,{winch,rig,ramp}=tow.n;
  assert.ok(p.z>=-.001&&p.z<=.861);
  if(prev){
   assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y)<.12&&Math.abs(p.z-prev.z)<.042,'continuous pull');
   if(p.x!==prev.x&&!heavy)near(ramp,1);
  }
  if(rig.connected){
   const pitch=(flip?-1:1)*p.pitch,d=wreck.frontExtent,h=heavy?.72:.40;
   near(winch.x,p.x+d*Math.cos(pitch)-h*Math.sin(pitch));
   near(winch.z,p.z+d*Math.sin(pitch)+h*Math.cos(pitch));
  }
  if(!heavy&&rig.lock>0){
   near(Math.abs(rig.axles[0].u-rig.axles[1].u),1.84);
   near(p.z,.86);
  }
  if(heavy){
   near(ramp,0);
   if(rig.lift>0){
    const axle=wreck.frontExtent*(flip?.65:.63),pivot=wreck.frontExtent*(flip?.63:.65);
    near(rig.fork,p.x-tow.p.x+axle*Math.cos(p.pitch));
    near(p.z,pivot*Math.sin(Math.abs(p.pitch)));
   }
  }
  prev=p;
 }
 near(prev.z,0);near(prev.x,wreck.x);
}

// Exercise the shared depth-buffer path at both camera detail budgets.
function frame(scene,t,mirror=false,unload=0){
 const [car,tow]=view(scene,t,unload),{x,y}=tow.p;
 const width=960,height=270,scale=47;
 const project=(a,b,z=0)=>[width*.71+(a-x)*scale,193+((b-y)*.40-z)*scale];
 const camera={near:.35,width,height,eye:{x,y:y+18,z:7},viewDepth:(a,b,z=0)=>18+y-b-z*.40,tilt:.40,depthCos:1,depthSin:.40,scaleAt:()=>scale,project};
 const raw=[],env={ctx:{},camera,P:project,ambient:1,shade:c=>c,oblique:true,yaw:-Math.PI/2,quality:1,weather:{rain:0,mist:0},sunlight:{level:1},g:{worldT:t,steering:0,signal:0,v:0},visualT:t,mirror,glow:()=>{},recoveryFaces:raw};
 renderVehicleMesh(env,x,y,0,{style:'recovery'},8,2.4,2.5,tow.n.color,false,tow.n);
 const count=raw.length;
 assert.ok(raw.every(f=>f.points.every(q=>q.every(Number.isFinite))));
 if(scene.wreck.damage&&t===7){
  const {length,width,frontExtent,damage}=scene.wreck;
  const [u,v,z]=assets.DrivingAuthoredMesh.deformBody([frontExtent,0,.40],length,width,scene.wreck.height,damage);
  assert.ok(u<frontExtent-.1,'fixture has a crushed bumper');
  assert.ok(raw.some(f=>f.points.some(([a,b,h])=>Math.abs(a-car.p.x-u)<.001&&Math.abs(b-car.p.y-v)<.055&&Math.abs(h-z)<.001)),'line reaches the deformed tow eye');
 }
 if(tow.n.ramp===1)assert.ok(raw.some(f=>f.points.some(([u,v,z])=>Math.abs(u-x+7.32)<.001&&Math.abs(z)<.001)));
 const v=scene.heavy?{style:'bus',height:3.05}:E.classicProfile(scene.wreck.model);
 renderVehicleMesh(env,car.p.x,car.p.y,car.p.a,v,car.n.length,car.n.width,v.height,'#ae3d21',false,car.n);
 const pixels=new Uint8ClampedArray(width*height*4);
 citizenRaster(citizenProjectedFaces(raw,camera),{x:0,y:0,w:width,h:height},width,height,pixels,new Float32Array(width*height));
 assert.ok(pixels.some(Boolean));
 return {count,pixels};
}
for(const heavy of [false,true])for(const t of [5,7,11,13,15,17]){
 const scene=fixture(heavy);
 if(!heavy)scene.wreck.damage={severity:.56,angle:0};
 const main=frame(scene,t),mirror=frame(scene,t,true);
 assert.ok(main.count>mirror.count,'mirrors omit fine fittings');
 assert.ok(main.count<700&&mirror.count<500,'geometry budget');
}
console.log('PASS staged recovery, wheel contact, cable attachment, restraints, yard release and both cameras');
