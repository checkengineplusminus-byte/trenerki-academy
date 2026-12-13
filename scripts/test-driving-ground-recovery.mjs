
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const html=read('driving-world.html'),E=new Function(read('driving-world-engine.js')+'\nreturn worldEngine({population:false});')(),root={};
new Function('globalThis',read('driving-authored-mesh.js'))(root);
const a=html.indexOf(' function uniqueVehicleVisuals('),b=html.indexOf(' function clearInterpolation(',a);
const visible=new Function('E',html.slice(a,b)+';return recoveryGroupVisible')(E);
const p0=html.indexOf(' function citizenHash('),p1=html.indexOf(' function uniqueCitizens(',p0),m0=html.indexOf(' function citizenMesh('),m1=html.indexOf(' function estateBenchMesh(',m0),r0=html.indexOf('  function bicycleMotion('),r1=html.indexOf(' function previewVehicle(',r0);
const {renderVehicleMesh,citizenProjectedFaces,citizenRaster}=new Function('E','globalThis',html.slice(p0,p1)+html.slice(m0,m1)+html.slice(r0,r1)+';return {renderVehicleMesh,citizenProjectedFaces,citizenRaster};')(E,root);
let tested=0,groundCases=0,visibleSideMinimum=Infinity;
for(const s of E.urbanSites.filter(s=>['centre','village','estate'].includes(s.kind))){
 const g=E.fresh(E.defaultVehicle);Object.assign(g,{x:s.targetX,y:s.targetY});
 const bodies=E.pedestrianSceneBodies(g,g.x,g.y,85);
 for(const b of bodies.slice(0,24)){
  const p={id:'qa-'+groundCases,x:b.x,y:b.y,a:0,walking:true},q=E.pedestrianGroundPose(p,bodies);
  assert.ok(!q||bodies.every(o=>E.pedestrianClearance(q,o)>=.3399),'pedestrian placed on solid object');
  groundCases++;
 }
}
assert.ok(groundCases>=72);
const px=new Uint8ClampedArray(16*16*4),zb=new Float32Array(16*16);
const face=(d,occluder=false)=>({color:'#ff0000',occluder,points:[[1,1,d],[15,1,d],[15,15,d],[1,15,d]]});
citizenRaster([face(.5,true),face(.2)],{x:0,y:0,w:16,h:16},16,16,px,zb);assert.ok(!px.some(Boolean),'solid in foreground masks pedestrian');
citizenRaster([face(.2,true),face(.5)],{x:0,y:0,w:16,h:16},16,16,px,zb);assert.equal(px[4*(8*16+8)+3],255,'pedestrian in foreground remains visible');
for(const id of ['126p','125p','polonez','zuk','nysa','lublin']){
 const v=E.classicProfile(id),scene={wreck:{...v,id:'qa',kind:'car',model:id,x:14000,y:22000,a:0,frontExtent:v.length/2},plan:{x:14000+8.1+v.length/2,y:22000,a:0,reverse:0,flip:false,road:0,dir:1},heavy:false,elapsed:6,departed:0};
 for(const time of [6,10,14]){
  const w=E.recoveryWreckPose(scene,time),truck=E.recoveryTruckPose(scene,time),actor={kind:'car',id:'qa',model:id,recoveryBody:true,crashed:true,towZ:w.z,towPitch:w.pitch},tow={kind:'tow',id:'recovery-truck-qa',ramp:1,recoveryPhase:'winching'};
  for(const yaw of [0,Math.PI/2,Math.PI]){
   const f=Math.cos(yaw),s=Math.sin(yaw),camX=truck.x-20*f,camY=truck.y-20*s,near=.35,depth=(x,y,z=0)=>(x-camX)*f+(y-camY)*s;
   const camera={near,width:390,height:400,eye:{x:camX,y:camY,z:3},viewDepth:depth,tilt:0,depthCos:1,depthSin:0,scaleAt:(x,y)=>250/Math.max(near,depth(x,y)),project:(x,y,z=0)=>{const d=depth(x,y);return d>=near?[195+(-(x-camX)*s+(y-camY)*f)*250/d,200+(3-z)*250/d]:null;}};
   const raw=[],env={ctx:{},camera,P:camera.project,ambient:1,shade:(c,k)=>c,polygon:()=>{},oblique:true,yaw,quality:1,weather:{rain:0,mist:0},sunlight:{level:1},g:{worldT:0,steering:0,signal:0,v:0},visualT:0,glow:()=>{},recoveryFaces:raw};
   renderVehicleMesh(env,truck.x,truck.y,truck.a,{style:'recovery',color:'#d8a24b'},8,2.4,2.5,'#d8a24b',false,tow);
   const n=raw.length;renderVehicleMesh(env,w.x,w.y,w.a,v,v.length,v.width,v.height,'#ec12ad',false,actor);
   const tagged=raw.map((f,i)=>({...f,color:i<n?'#112233':'#ec12ad'})),faces=citizenProjectedFaces(tagged,camera),buf=new Uint8ClampedArray(390*400*4),zbuf=new Float32Array(390*400);
   citizenRaster(faces,{x:0,y:0,w:390,h:400},390,400,buf,zbuf);
   let count=0;for(let i=0;i<buf.length;i+=4)if(buf[i]===236&&buf[i+1]===18&&buf[i+2]===173)count++;
   if(yaw===Math.PI/2){assert.ok(count>=25,'wreck missing from side '+id+' '+time);visibleSideMinimum=Math.min(visibleSideMinimum,count);}
   assert.ok(visible({truck:{n:tow,p:truck},wreck:{n:actor,p:w}},camera),'visible pair incorrectly culled');
   if(yaw===Math.PI/2){
    // At the same LOD, indexing the load must keep its exact colours and
    // occlusion against the moving ramp, including the intermediate pose.
    const packed=raw.slice(0,n);packed.loads=[];
    renderVehicleMesh({...env,dpr:5,recoveryFaces:packed},w.x,w.y,w.a,v,v.length,v.width,v.height,'#ec12ad',false,actor);
    assert.ok(packed.loads.length,'missing indexed load '+id);
    const raster=parts=>{
     const pixels=new Uint8ClampedArray(buf.length);
     citizenRaster(citizenProjectedFaces(parts,camera),{x:0,y:0,w:390,h:400},390,400,pixels,new Float32Array(zbuf.length),parts.loads);
     return pixels;
    };
    const expected=raster(raw),actual=raster(packed);
    assert.ok(actual.every((v,i)=>v===expected[i]),'indexed load pixels changed '+id+' '+time);
   }
   tested++;
  }
 }
}
const camera={near:.35,width:390,height:400,viewDepth:(x,y,z=0)=>x,project:(x,y,z=0)=>x>=.35?[195+y*100/x,200+(1.6-z)*100/x]:null};
const pair=x=>({truck:{n:{kind:'tow',ramp:1},p:{x,y:0,a:0}},wreck:{n:{kind:'car',length:4,width:1.8,recoveryBody:true},p:{x:x+5,y:0,a:0}}});
for(const view of [{...camera,origin:{x:0,y:0},reach:85},{...camera,x:0,y:0,radius:85}]){
 for(const x of [115,121,340])assert.equal(visible(pair(x),view),false,'distant convoy rendered outside local view');
 for(const x of [50,91])assert.ok(visible(pair(x),view),'clipped visible body or ramp');
}
assert.ok(visible({truck:{n:{kind:'tow',ramp:1},p:{x:-.1,y:0,a:0}},wreck:{n:{kind:'car',length:4,width:1.8,recoveryBody:true},p:{x:-2,y:0,a:0}}},camera),'retain partially visible pair with both centres behind near plane');
assert.equal(tested,54);
console.log(JSON.stringify({groundCases,recoveryFrames:tested,minimumVisibleWreckPixels:visibleSideMinimum,nearPlaneCases:1,depthTests:2}));

await import("./test-driving-saved-journey.mjs");
