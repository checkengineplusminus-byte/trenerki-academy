// Exercise the same local geometry used by traffic, mirrors and replays.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
import Mesh from '../public/academy/driving-authored-mesh.js';
const E=worldEngine({population:false}),root={DrivingAuthoredMesh:Mesh};
const read=f=>readFileSync(new URL('../public/academy/driving-'+f,import.meta.url),'utf8');
const html=read('world.html');
new Function('globalThis',read('authored-renderer.js'))(root);
function section(a,b){
 const i=html.indexOf(a),j=html.indexOf(b,i);
 assert.ok(i>0&&j>i,a);return html.slice(i,j);
}
const {renderVehicleMesh,bicycleMotion,bicycleLeg,singleTrackAxle,citizenMesh}=new Function('E','globalThis',
 section(' function citizenHash(',' function uniqueCitizens(')+
 section(' function citizenMesh(',' function estateBenchMesh(')+
 section('  function bicycleMotion(',' function previewVehicle(')+
 ';return {renderVehicleMesh,bicycleMotion,bicycleLeg,singleTrackAxle,citizenMesh};')(E,root);
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const distance=(a,b)=>Math.hypot(...b.map((n,i)=>n-a[i]));
const road=E.roads.find(r=>!r.oneway&&r.len>200&&!r.feature.closed);
// In real lanes d grows on both sides of the road, not just dir=1.
for(const dir of [-1,1]){
 const rider={id:'road-bike-'+dir,dir,kind:'cycle',road:road.id,d:22,v:4};
 const start=E.npcPoint(rider),m=bicycleMotion(rider,80,start.x,start.y);
 const next={...rider,d:22.2},end=E.npcPoint(next),n=bicycleMotion(next,80.05,end.x,end.y);
 assert.ok(Math.abs(delta(m.wheel,n.wheel)+.2/.34)<1e-7);
 assert.ok(Math.abs(delta(m.crank,n.crank)+.2/.85)<1e-7);
 assert.deepEqual(bicycleMotion(next,80.05,end.x,end.y),n,'same phase in mirror');
 const through=bicycleMotion({...next,d:0,road:road.id+1},80.10,end.x+.2,end.y);
 assert.ok(Math.abs(delta(n.crank,through.crank)+.2/.85)<1e-7,'crank continuity after d resets');
 const car=n=>root.DrivingAuthoredRenderer.wheelRoll({visualT:10},{tireRadius:.34},false,n);
 assert.ok(Math.abs(delta(car(rider),car(next))-.2/.34)<1e-7);
}
for(let i=0;i<128;i++)for(const side of [-1,1]){
 const leg=bicycleLeg([-.215,0,.93],i*Math.PI/64,side);
 assert.ok(Math.abs(distance(leg.root,leg.knee)-.375)<1e-9);
 assert.ok(Math.abs(distance(leg.knee,leg.foot)-.375)<1e-9);
 assert.ok(Math.abs(leg.foot[2]+.025-.075-leg.pedal[2]-.010)<1e-9);
}
for(const side of [-1,1])for(let i=1;i<=32;i++){
 const axis=singleTrackAxle(.73,.32,{impactSpeed:14,fallRoll:1.43,side},0,{severity:i/34,angle:0});
 assert.ok(axis.x<.73&&axis.y*side>0&&axis.yaw*side>0);
 assert.equal(axis.point(0,0,-.32)[2],0);
 const center=axis.point(0,0,0),angle=i*Math.PI/16;
 assert.ok(Math.abs(distance(center,axis.point(.32*Math.cos(angle),0,.32*Math.sin(angle)))-.32)<1e-10,'rigid wheel radius after fork deformation');
}
console.log('PASS both directions, transition through junction, 256 paired leg lengths, 64 deformed forks');
let damageCases=0;
for(const {spec:s} of Object.values(Mesh.models)){
 if(s.trackOnly)continue;
 for(const side of [-1,1])for(const front of [-1,1]){
  const x=front*s.length*.48,y=side*s.width*.38;
  const d={severity:.81,angle:front===1?0:Math.PI,lever:front*y};
  const deform=p=>Mesh.deformBody(p,s.length,s.width,s.height,d);
  const local=[x,y,s.height*.39],far=[x,-y,s.height*.39],roof=[x,y,s.height*.96],opposite=[-x,y,s.height*.39];
  assert.ok(distance(local,deform(local))>3*distance(far,deform(far)));
  assert.ok(distance(local,deform(local))>distance(roof,deform(roof)));
  assert.deepEqual(deform(opposite),opposite);
  damageCases++;
 }
}
console.log('PASS',damageCases,'front/rear, left/right crush fields, protected roof and opposite panel');
const shade=c=>c,depth=(x,y,z)=>x-.1*z;
for(let i=0;i<8;i++){
 let last=null;
 for(const t of [0,.15,.28,.42,.61,.74,.86,1]){
  const p={x:1,y:3,id:'falling',fallDuration:1,fallElapsed:t,falling:true,fallSide:i%2?1:-1,a:i*Math.PI/4,originalHeading:0,impactSpeed:i*2};
  const points=[];
  citizenMesh(p,t,16,depth,ps=>points.push(...ps),shade,1);
  assert.ok(points.length>300&&points.every(q=>q.every(Number.isFinite)&&q[2]>=.007));
  const max=Math.max(...points.map(q=>q[2]));
  if(t===0)assert.ok(max>1.4);
  if(t===1)assert.ok(max<.72);
  if(last)assert.ok(Math.abs(max-last)<.92);
  last=max;
 }
}
console.log('PASS 64 non-graphic fall poses, grounded contacts and settled torso');
let cases=0,peak=0;
for(const id of ['cycle','wsk','ogar','osa'])for(const dir of [1,-1])for(const fallen of [false,true])for(const sc of [9,21,49,123]){
 const cycle=id==='cycle',profile=cycle?{style:'cycle',color:'#465464'}:E.classicProfile(id);
 const actor={id:'bike-'+id,model:id,kind:cycle?'cycle':'motorcycle',v:fallen?0:5,dir,d:7,road:road.id,...fallen?{riderDetached:true,impactSpeed:10,fallRoll:dir*1.43,crashed:true,side:dir}:{}};
 const faces=[],camera={width:720,height:540,tilt:.24,scaleAt:()=>sc,depth,eye:{x:10,y:3,z:2}};
 const env={ctx:{},P:(x,y,z)=>[x,y-z],recoveryFaces:faces,camera,g:{worldT:70,v:0,steering:0},ambient:1,shade,polygon:()=>{},weather:{},sunlight:{level:1},visualT:70,oblique:true,yaw:.31,quality:1};
 renderVehicleMesh(env,0,0,0,profile,cycle?1.8:2.1,cycle?.65:.8,1.1,'#465464',false,actor);
 assert.ok(faces.length>32&&faces.every(f=>f.points.every(p=>p.every(Number.isFinite))));
 if(cycle&&!fallen)assert.ok(faces.length<500,'bounded cyclist and wheel geometry');
 if(!fallen&&cycle&&sc>36){
  const tread=faces.filter(f=>f.color==='#343b3d');
  assert.ok(tread.length>=12,'both tyres have physical tread');
  assert.ok(tread.every(f=>Math.abs(f.points[0][1]-f.points[1][1])>.018),'visible width from the rear');
 }
 if(cycle)peak=Math.max(peak,faces.length);
 cases++;
}
console.log('PASS',cases,'two-wheeler meshes, maximum cyclist primitives',peak);
