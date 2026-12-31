import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import mesh from '../public/academy/driving-authored-mesh.js';

const E=engine({population:false});
const near=(x,y,err=.0001)=>assert.ok(Math.abs(x-y)<err,x+' != '+y);
const slope=.86/3.4,normal=Math.hypot(1,slope);
let samples=0;
for(const name of ['126p','125p','polonez','syrena','warszawa','lada2104','zuk','nysa','lublin','jelcz043','autosan','training-car']){
 const training=name==='training-car',spec=training?mesh.trainingSpec:mesh.models[name].spec;
 const heavy=spec.length>5.25,front=spec.length/2-spec.frontOverhang,rear=front-spec.wheelbase;
 const radius=spec.tireRadius;
 for(const sign of [1,-1]){
  const yaw=2.24,cos=Math.cos(yaw),sin=Math.sin(yaw),gap=8.1+spec.length/2;
  const plan={a:yaw,x:1100,y:1200,flip:sign<0,reverse:0,road:0,dir:1};
  const wreck={id:'winch',kind:heavy?'bus':training?'learner':'car',model:training?undefined:name,
   trainingIndex:training?6:undefined,x:plan.x-gap*cos,y:plan.y-gap*sin,a:yaw+(sign<0?Math.PI:0),
   length:spec.length,width:spec.width,frontExtent:spec.length/2};
  const scene={id:wreck.id,heavy,plan,wreck,departed:0},g={npcRecovery:[scene]};
  const along=p=>(p.x-plan.x)*cos+(p.y-plan.y)*sin;
  let prior=-Infinity;
  for(let frame=0;frame<=200;frame++){
   scene.elapsed=6+frame*.04;
   const [load,tow]=E.recoverySceneView(g,scene),p=load.p;
   const local=along(p),tilt=p.pitch,rig=tow.n.rig;
   assert.ok(local>=prior-1e-6);
   prior=local;
   const bodies=E.recoveryActors(g),truck=bodies.find(b=>b.kind==='tow');
   near(along(truck)+truck.length/2,4);
   near(along(truck)-truck.length/2,heavy?-4:-7.32);
   if(frame&& !heavy)for(const travel of load.n.towRoll)assert.ok(travel*sign>0);
   if(heavy){
    const axle=sign>0?front:-rear,pivot=sign>0?-rear:front;
    near(p.z,pivot*Math.sin(Math.abs(tilt)));
    if(rig.lift>0)near(rig.fork,local+axle*Math.cos(tilt));
   }else for(const axle of [front,rear]){
    // A tyre must be tangent to exactly one of the road, ramp, lip or
    // platform supports. Check distances normal to the actual surfaces.
    const x=local+sign*(axle*Math.cos(tilt)-radius*Math.sin(tilt));
    const h=p.z+axle*Math.sin(tilt)+radius*Math.cos(tilt);
    const foot=(x+7.32+h*slope)/(1+slope*slope);
    const distance=Math.min(x< -7.32?h:Infinity,x>=-3.92?h-.86:Infinity,
     foot>=0&&foot<=3.4?(h-slope*(x+7.32))/normal:Infinity,Math.hypot(x+3.92,h-.86));
    near(distance,radius);
   }
   samples++;
  }
  scene.elapsed=17;
  const [car,truck]=E.recoverySceneView(g,scene);
  if(!heavy){
   const [a,b]=truck.n.rig.axles;
   near(a.u,along(car.p)+sign*front);near(b.u,along(car.p)+sign*rear);
   near(a.track*2,spec.frontTrack);near(b.track*2,spec.rearTrack);
   assert.ok(along(car.p)+spec.length/2<=1.221,'bumper clears the winch drum');
  }
  near(E.recoveryActors(g).find(b=>b.kind==='tow').length,8);
  scene.unload=8;
  const [released]=E.recoverySceneView(g,scene);
  near(along(released.p),-gap);
  for(const travel of released.n.towRoll)near(travel,0);
 }
}
console.log('PASS',samples,'winch poses, both ends, tyre contact, rolling, folded ramps and wheel restraints');
