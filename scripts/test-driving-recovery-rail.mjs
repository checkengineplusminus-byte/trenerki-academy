import assert from "node:assert/strict";
import fs from "node:fs";
const read=name=>fs.readFileSync(new URL("../public/academy/"+name,import.meta.url),"utf8");
const html=read("driving-world.html"),E=new Function(read("driving-world-engine.js")+"\nreturn worldEngine({population:false});")(),root={};
new Function("globalThis",read("driving-authored-mesh.js"))(root);
const a=html.indexOf(" function uniqueVehicleVisuals("),b=html.indexOf(" function clearInterpolation(",a);
const group=new Function(html.slice(a,b)+";return recoveryVisualGroups")();
const p0=html.indexOf(" function citizenHash("),p1=html.indexOf(" function uniqueCitizens(",p0),m0=html.indexOf(" function citizenMesh("),m1=html.indexOf(" function estateBenchMesh(",m0);
const r0=html.indexOf("  function bicycleMotion("),r1=html.indexOf(" function previewVehicle(",r0);
const {renderVehicleMesh,citizenProjectedFaces,citizenRaster}=new Function("E","globalThis",html.slice(p0,p1)+html.slice(m0,m1)+html.slice(r0,r1)+";return {renderVehicleMesh,citizenProjectedFaces,citizenRaster};")(E,root);
let poses=0,frames=0;
for(const id of ["126p","125p","polonez","zuk","nysa","lublin"])for(const flip of [false,true]){
 const v=E.classicProfile(id),gap=8.1+v.length/2,scene={wreck:{...v,id:"qa-wreck",x:14000,y:22000,a:flip?Math.PI:0,frontExtent:v.length/2},plan:{x:14000+gap,y:22000,a:0,reverse:0,flip,road:0,dir:1},heavy:false,elapsed:6,departed:0};
 let last=E.recoveryWreckPose(scene,6);
 for(let i=1;i<=160;i++){const p=E.recoveryWreckPose(scene,6+i*.05);assert.ok([p.x,p.y,p.z,p.pitch,p.a].every(Number.isFinite)&&p.z>=-.001&&p.z<=.861&&Math.abs(p.pitch)<=.30&&Math.abs(p.z-last.z)<.04);last=p;poses++;}
 assert.ok(Math.abs(last.z-.86)<1e-7&&Math.abs(last.pitch)<1e-7);
 for(const time of [6,8,10,12,14]){
  const w=E.recoveryWreckPose(scene,time),truck=E.recoveryTruckPose(scene,time),actor={kind:"car",id:"qa-wreck",recoveryBody:true,crashed:true,towZ:w.z,towPitch:w.pitch,damage:{severity:.65,side:1}},tow={kind:"tow",id:"recovery-truck-qa-wreck",ramp:1,load:null,recoveryPhase:"winching"};
  const pair=group([{n:actor,p:w},{n:{...tow,load:{n:actor,p:w}},p:truck}]);assert.equal(pair.groups.length,1);assert.equal(pair.others.length,0);assert.equal(pair.groups[0].truck.n.load,null);
  for(const yaw of [0,Math.PI/2,Math.PI]){
   const camX=truck.x-18*Math.cos(yaw),camY=truck.y-18*Math.sin(yaw),f=Math.cos(yaw),s=Math.sin(yaw),near=.35,depth=(x,y,z=0)=>(x-camX)*f+(y-camY)*s;
   const camera={near,width:390,height:844,eye:{x:camX,y:camY,z:3},viewDepth:depth,tilt:0,depthCos:1,depthSin:0,scaleAt:(x,y)=>250/Math.max(near,depth(x,y)),project:(x,y,z=0)=>{const d=depth(x,y);return d>=near?[195+(-(x-camX)*s+(y-camY)*f)*250/d,422+(3-z)*250/d]:null;}};
   const raw=[],env={ctx:{},camera,P:camera.project,ambient:.55,shade:(c,k)=>c,polygon:()=>{},oblique:true,yaw,quality:1,weather:{rain:0,mist:0},sunlight:{level:.2},g:{worldT:0,steering:0,signal:0,v:0},visualT:0,glow:()=>{},recoveryFaces:raw};
   renderVehicleMesh(env,truck.x,truck.y,truck.a,{style:"recovery",color:"#d8a24b"},8,2.4,2.5,"#d8a24b",false,{...tow,loaded:true});
   const start=raw.length;assert.ok(start>100);
   renderVehicleMesh(env,w.x,w.y,w.a,v,v.length,v.width,v.height,"#e8b45b",false,actor);
   const wreck=raw.slice(start);assert.ok(wreck.length>100&&wreck.every(face=>face.points.every(q=>q.every(Number.isFinite))));
   const z=wreck.flatMap(f=>f.points.map(p=>p[2]));assert.ok(Math.max(...z)-Math.min(...z)>v.height*.8);
   const faces=citizenProjectedFaces(raw,camera);assert.ok(faces.length>100);
   const px=new Uint8ClampedArray(195*422*4),zb=new Float32Array(195*422);citizenRaster(faces,{x:0,y:0,w:390,h:844},195,422,px,zb);
   let count=0;for(let i=3;i<px.length;i+=4)if(px[i])count++;assert.ok(count>70);frames++;
  }
 }
}
for(const detail of ["high","low"]){
 const mesh=root.DrivingAuthoredMesh.models.konstal105na.build(detail),wheels=mesh.parts.filter(p=>p.wheel);
 assert.equal(wheels.length,8);assert.equal(mesh.spec.railWheelType,"flanged-steel");
 for(const wheel of wheels){assert.ok(wheel.wheel.rail&&Math.abs(Math.abs(wheel.center[1])-1.435/2)<1e-8);assert.ok(wheel.vertices.every(Number.isFinite));for(let i=6;i<wheel.vertices.length;i+=7)assert.ok(wheel.vertices[i]!==1&&wheel.vertices[i]!==3,"no rubber tyre or chrome hubcap");}
}
assert.equal(poses,1920);assert.equal(frames,180);
console.log("PASS: "+poses+" axle-contact loading poses, "+frames+" combined recovery frames, flanged steel tram wheels at both detail levels.");

await import("./test-driving-ground-recovery.mjs");
await import("./test-driving-settlement-details.mjs");

await import("./test-driving-stability.mjs");

await import("./test-driving-p0.mjs");
