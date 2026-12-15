import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),read=n=>readFileSync(new URL('../public/academy/'+n,import.meta.url),'utf8');
const E=new Function(read('driving-world-engine.js')+';return worldEngine({population:false});')();
const Mesh=require('../public/academy/driving-authored-mesh.js'),root={DrivingAuthoredMesh:Mesh};
new Function('globalThis',read('driving-authored-renderer.js'))(root);
const R=root.DrivingAuthoredRenderer;

// An independent pinhole-light projection oracle. The shadow must contain
// all eight projected corners and extend away from the light, on the floor.
let shadows=0;
for(const angle of [0,.3,1.57,2.8])for(const distance of [0,3,8,15,24])for(const height of [1.7,3.1]){
 const caster={x:distance,y:2,a:angle,length:4.6,width:1.9,height},lamp={hx:0,hy:0,height:8,power:.9},s=E.lampShadow(caster,lamp);
 if(!s)continue;
 assert.ok(s.alpha>0&&s.alpha<=.16);assert.ok(s.points.length>=4&&s.points.length<=8);
 const inside=p=>s.points.every((a,i)=>{const b=s.points[(i+1)%s.points.length];return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=-1e-8;});
 for(const z of [0,height])for(const u of [-2.3,2.3])for(const v of [-.95,.95]){
  const x=distance+Math.cos(angle)*u-Math.sin(angle)*v,y=2+Math.sin(angle)*u+Math.cos(angle)*v,k=8/(8-z);
  assert.ok(inside([x*k,y*k]),'projected corner outside shadow');
 }
 assert.ok(s.points.every(p=>p.every(Number.isFinite)&&Math.abs(p[2]-.015)<1e-10));shadows++;
}
assert.equal(E.lampShadow({x:100,y:0},{x:0,y:0,height:8}),null);
assert.equal(E.lampShadow({x:1,y:0,height:2},{x:0,y:0,height:1}),null);
assert.equal(E.lampShadow({x:1,y:0},{x:0,y:0,height:8,power:0}),null);
const p={x:7,y:0,height:1.8};assert.ok(E.lampShadow(p,{x:0,y:0,height:8}).alpha>E.lampShadow(p,{x:0,y:0,height:8,power:.2}).alpha);

// Rays hit fixed facades, never screen-space colour samples or another car.
const blue={x:10,y:-3,w:5,h:6,height:12,color:'#426c98'},red={x:20,y:-3,w:5,h:6,height:12,color:'#a24637'};
const sample=R.reflectionSample([0,0,1],[1,0,0],[red,blue]);
assert.deepEqual(sample,R.reflectionSample([0,0,1],[1,0,0],[blue,red]));
assert.ok(sample[2]>sample[0]);assert.equal(R.reflectionSample([0,0,1],[-1,0,0],[blue]),null);
assert.equal(R.reflectionSample([0,10,1],[1,0,0],[blue]),null);assert.equal(R.reflectionSample([0,0,20],[1,0,0],[blue]),null);
assert.deepEqual(sample,R.reflectionSample([50000,50000,1],[1,0,0],[{...blue,x:50010,y:49997}]),'reflection fixed in world coordinates');
const lamps=[{id:'a',hx:0,hy:0,height:8},{id:'b',hx:12,hy:0,height:8},{id:'c',hx:50,hy:0,height:8}];
const mat=E.visualMaterials(3,0,lamps,.8);
assert.equal(mat.lights.length,2);assert.ok(mat.lights.every(l=>l.power===.8));assert.equal(E.visualMaterials(3,0,lamps,0).lights.length,0);
assert.deepEqual(mat,E.visualMaterials(3,0,[...lamps].reverse(),.8));
assert.notEqual(mat.sampleStamp,E.visualMaterials(4,0,lamps,.8).sampleStamp);

// Stable wardrobe even after changing view, riding pose, fallback tint, and
// evicting the bounded cache. None of these may choose another outfit.
const html=read('driving-world.html'),profileCode=html.slice(html.indexOf(' function citizenHash('),html.indexOf(' function citizenHeading('));
const makeProfiles=()=>new Function(profileCode+';return {citizenProfile,buildCitizenProfile};')();
let profiles=0;
for(let i=0;i<120;i++){
 const actor={id:'citizen-'+i,role:i%2?'woman':'adult'},A=makeProfiles(),plain=A.citizenProfile(actor,'#ff0000');
 assert.deepEqual(plain,A.citizenProfile({...actor,riding:'cycle'},'#0000ff'));
 assert.deepEqual(plain,makeProfiles().citizenProfile({...actor,riding:'motorcycle'},'#0000ff'));
 profiles++;
}
const service=makeProfiles();assert.deepEqual(service.citizenProfile({id:'rescue-1',role:'service'},'#ff0000'),makeProfiles().citizenProfile({id:'rescue-1',role:'service'},'#0000ff'));

// Shared training geometry: no silhouette, lamp or palette swap under load.
const near=Mesh.buildTrainingCar('high'),far=Mesh.buildTrainingCar('traffic');
assert.equal(near.parts.length,5);assert.ok(near.triangles<3600&&near.triangles>1500);
for(let i=0;i<near.parts.length;i++)assert.deepEqual(near.parts[i].vertices,far.parts[i].vertices);
const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],materials=new Set();
for(const part of near.parts)for(let i=0;i<part.vertices.length;i+=7){
 assert.ok(part.vertices.slice(i,i+7).every(Number.isFinite));materials.add(part.vertices[i+6]);
 for(let k=0;k<3;k++){const n=part.vertices[i+k]+part.center[k];min[k]=Math.min(min[k],n);max[k]=Math.max(max[k],n);}
}
assert.ok(max[0]-min[0]>=4.6&&max[0]-min[0]<4.63);assert.ok(max[1]-min[1]>1.9&&max[1]-min[1]<2.1);
assert.ok(min[2]>-.001&&max[2]<=1.551);for(const material of [0,1,2,3,4,5,6,7,8,9,11,13])assert.ok(materials.has(material));
assert.equal(Mesh.models['training-car'],undefined,'visual upgrade cannot create a new purchasable vehicle or change physics');
for(const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new Function(script[1]);
console.log('PASS restrained scene materials',JSON.stringify({shadowCases:shadows,wardrobeCases:profiles,trainingTriangles:near.triangles,existingModels:Object.keys(Mesh.models).length}));

// Geometry and lettering must agree. The light glyphs were previously
// hidden by a light panel closer to the camera.
const glyphs=Mesh.registrationPart(near.spec,'player').vertices;
for(let i=0;i<glyphs.length;i+=7){
 assert.ok(Math.abs(glyphs[i])>near.spec.length/2+.008);
 assert.ok(Math.abs(glyphs[i+1])<.252);
 assert.ok(glyphs[i+2]>=near.spec.plateZ&&glyphs[i+2]<near.spec.plateZ+.10);
}
const travel=new Function(html.slice(html.indexOf(' function distanceOpacity('),html.indexOf(' function softenDistance('))+';return distanceOpacity')();
for(const mist of [0,.22,.65]){
 let opacity=1;
 for(let d=0;d<=170;d+=.25){
  const alpha=travel(d,165,mist);
  assert.ok(alpha>=0&&alpha<=opacity&&opacity-alpha<.012);opacity=alpha;
 }
 assert.equal(opacity,0);assert.equal(travel(30,165,mist),1);
}
const hills=E.roads.map(E.roadTerrain).filter(Boolean);assert.ok(hills.length>100);
for(const h of hills){
 const r=h.r;assert.ok(!r.urban&&!r.station&&!r.waterCrossings?.length);
 for(const u of [0,h.buffer,h.end,r.len]){assert.equal(E.roadHeight(h,u),0);assert.equal(E.roadSlope(r,u,r.a),0);}
 for(let i=1;i<11;i++){
  const u=h.buffer+h.period*i/12,actual=(E.roadHeight(h,u+.01)-E.roadHeight(h,u-.01))/.02;
  const slope=E.roadSlope(r,u,r.a);
  assert.ok(Math.abs(actual-slope)<1e-6&&Math.abs(slope)<.048);
  assert.ok(Math.abs(E.roadSlope(r,u,r.a+Math.PI)+slope)<1e-8);
 }
}
const renderer=read('driving-authored-renderer.js');
const shift=new Function(renderer.slice(renderer.indexOf('function groundAnchorShift('),renderer.indexOf('function parkedViewKey('))+';return groundAnchorShift;')();
const m=[2,0,0,0,0,2,0,0,0,0,1,0,0,0,0,1],prev={matrix:m};
for(let i=-8;i<=8;i++){
 const matrix=m.slice();matrix[12]=i*.001;matrix[13]=i*.003;
 const move=shift(prev,{matrix,w:180,h:140},4.6,1.9);
 assert.ok(Math.abs(move.dx-i*.09)<1e-6&&Math.abs(move.dy+i*.21)<1e-6&&move.error<1e-6);
}
console.log('PASS plate depth, continuous mist, grade in both directions and parking contact anchors',hills.length);

// Drive past the same car on both sides and check the four contact patches
// against the current pinhole projection whenever a cached view is reused.
{
 const chase=new Function(html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='))+';return chaseCamera')();
 const scope={DrivingAuthoredMesh:Mesh};
 const injection='root.DrivingAuthoredRenderer={';
 new Function('globalThis',renderer.replace(injection,'root.parkingKey=parkedViewKey;'+injection))(scope);
 let reused=0,worst=0,attempts=0;
 for(const [width,height,ratio] of [[390,700,.7],[1280,720,.45],[1280,720,1]])for(const side of [-1,1])for(const angle of [0,.28,1.57]){
  const car={id:'park-'+side+'-'+angle+'-'+width+'-'+ratio,site:27,v:0},saved=new Map();
  for(let frame=0;frame<200;frame++){
   const yaw=.035*Math.sin(frame*.012);
   const camera=chase(frame*.26,0,yaw,width,height,4,{length:4.6,width:1.9,height:1.55},0,width<600);
   const env={camera,P:camera.project,pressure:2,dpr:ratio,yaw,quality:0,ambient:1};
   const q=scope.DrivingAuthoredRenderer.projection(env,46,side*6.7,angle,4.6,1.9,1.55,car);
   if(!q?.complete)continue;
   attempts++;
   const k=scope.parkingKey(env,q,{id:'125p'},4.6,1.9,1.55,'#789888',car);
   if(!saved.has(k)){saved.set(k,q.matrix);continue;}
   reused++;
   const A=saved.get(k);
   for(const x of [-.31*4.6,.31*4.6])for(const y of [-.42*1.9,.42*1.9]){
    const d=A[3]*x+A[7]*y+A[15],u=(A[0]*x+A[4]*y+A[12])/d,v=(A[1]*x+A[5]*y+A[13])/d;
    const px=q.x+(q.anchorX||0)+(1+u)*q.w/2,py=q.y+(q.anchorY||0)+(1-v)*q.h/2;
    const expected=camera.project(46+x*Math.cos(angle)-y*Math.sin(angle),side*6.7+x*Math.sin(angle)+y*Math.cos(angle));
    worst=Math.max(worst,Math.max(Math.abs(px-expected[0]),Math.abs(py-expected[1]))*ratio);
   }
  }
 }
 console.log('PARKING CONTACT',JSON.stringify({attempts,reused,worst}));
 assert.ok(reused>300&&worst<.48);
}

// An independent elevation oracle verifies the mirror and forward camera
// use the same road profile; the mirror must not show a flat road on a hill.
{
 const start=html.indexOf(' function terrainRelief('),end=html.indexOf(' function chaseCamera(',start);
 const optics=new Function('E',html.slice(start,end)+';return {terrainRelief,terrainMirror};')(E);
 let mirrorSamples=0;
 const h=hills.find(p=>p.grade>.044&&p.r.len>900);
 for(const fraction of [.25,.5,.75])for(const direction of [1,-1])for(const side of [-1,1]){
  const u=h.buffer+h.period*fraction,at=E.lane(h.r,1,u),pose={...at,a:h.r.a+(direction<0?Math.PI:0)};
  const flat=E.sideMirror(pose,side,1.9,160,75),mirror=optics.terrainMirror(flat,pose);
  assert.ok(mirror.terrain);
  const z0=E.roadHeight(h,u),slope=E.roadSlope(h.r,u,h.r.a);
  for(const offset of [-42,-24,24,42]){
   const p=E.lane(h.r,1,u+offset),rise=E.roadHeight(h,u+offset)-z0-slope*offset;
   const expected=flat.project(p.x,p.y,rise),actual=mirror.project(p.x,p.y,0);
   if(!expected){assert.equal(actual,null);continue;}
   assert.ok(Math.abs(actual[0]-expected[0])<1e-8&&Math.abs(actual[1]-expected[1])<.002,'mirror road must follow the common elevation');
   assert.ok(actual.every(Number.isFinite));mirrorSamples++;
  }
  assert.deepEqual(mirror.project(pose.x,pose.y,0),flat.project(pose.x,pose.y,0),'own wheels remain grounded');
 }
 const town=E.towns[0],flatPose={x:(town.left+town.right)/2,y:(town.top+town.bottom)/2,a:0};
 const view=E.sideMirror(flatPose,-1,1.9,160,75);
 assert.equal(optics.terrainMirror(view,flatPose),view,'flat city optics must retain their inexpensive path');
 assert.ok(mirrorSamples>=12);console.log('PASS shared hill profile in both mirror directions',mirrorSamples);
}

// Compare the same vehicle/drivetrain on the ascending and descending part
// of one surveyed profile. Check both compass directions, deliberate manual
// throttle, assisted speed control and release/braking on the actual step.
{
 const h=hills.find(p=>p.grade>.044&&p.r.len>900),r=h.r,dt=.025;
 function at(fraction,direction,speed,keys,manual=false){
  const u=h.buffer+h.period*fraction,g=E.fresh(E.defaultVehicle);
  Object.assign(g,E.lane(r,1,u,direction*r.width*.25),{a:r.a+(direction<0?Math.PI:0),v:speed,roadQuiz:null,t:100,worldT:100,gasTapOverride:manual});
  E.step(g,keys,dt,false);assert.ok(!g.accident&&!g.done);return g;
 }
 const uphill=at(.25,1,10,{gas:true},true),downhill=at(.75,1,10,{gas:true},true);
 assert.ok(downhill.v-uphill.v>.015,'manual throttle must feel gravity before advancing');
 const reverseUphill=at(.75,-1,10,{gas:true},true),reverseDownhill=at(.25,-1,10,{gas:true},true);
 assert.ok(reverseDownhill.v-reverseUphill.v>.015,'opposite heading must reverse grade forces');
 for(const fraction of [.25,.75]){
  const u=h.buffer+h.period*fraction,p=E.lane(r,1,u),limit=E.drivingLimit(E.locate(p.x,p.y,r.a),E.defaultVehicle),cap=limit/3.6;
  const assisted=at(fraction,1,cap,{gas:true});assert.ok(Math.abs(assisted.v-cap)<1e-8,'speed assist must hold the setpoint on either slope');
  const released=at(fraction,1,10,{}),braked=at(fraction,1,10,{brake:true});
  assert.ok(Math.abs(released.v-(10-3.5*dt))<1e-8&&braked.v<released.v);
 }
 console.log('PASS actual uphill/downhill drivetrain, opposing direction, assisted speed and brake priority');
}
