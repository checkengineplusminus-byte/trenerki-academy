import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Mesh from '../public/academy/driving-authored-mesh.js';

const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf(' const shadowSpecs='),html.indexOf(' function nearestShadowLamps('));
const E={
 practicePadAt:(x,y)=>x>500?{hill:true}:null,
 practiceElevation:(x,y)=>x>500?.1*y:0,
 bikeWheelbase:(_,length)=>.72*length
};
const {shadowBody,vehicleContact,vehicleCast}=new Function('E','globalThis',source+
 ';return {shadowBody,vehicleContact,vehicleCast}')(E,{DrivingAuthoredMesh:Mesh});
const ink=[];
const paint=(points,colour)=>{
 assert.ok(points.length>=3&&points.every(p=>p.length===3&&p.every(Number.isFinite)));
 assert.match(colour,/^rgba\(\d+,\d+,\d+,0\.\d+\)$/);
 ink.push(points);
};
const take=()=>ink.splice(0);
const average=(points,k)=>points.reduce((total,p)=>total+p[k],0)/points.length;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y);
const area=pts=>Math.abs(pts.reduce((v,[x,y],i)=>{
 const [a,b]=pts[(i+1)%pts.length];
 return v+x*b-y*a;
},0))*.5;

let poses=0;
for(const spec of [Mesh.trainingSpec,...Object.values(Mesh.models).map(m=>m.spec)]){
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
  const body=shadowBody({x:75,y:140,a,length:spec.length,width:spec.width,height:spec.height},spec.id);
  vehicleContact(body,paint,2);
  const layers=take(),contacts=layers.filter((_,index)=>index>=6&&index%2===0);
  assert.equal(contacts.length,spec.bogieWheelbase?8:4);
  for(const points of contacts){
   const x=average(points,0)-body.x,y=average(points,1)-body.y;
   const u=x*c+y*s,v=Math.abs(y*c-x*s);
   const axle=spec.length/2-spec.frontOverhang-(u>0?0:spec.wheelbase);
   near(Math.abs(u-axle),(spec.bogieWheelbase||0)*.5);
   near(v,(u>0?spec.frontTrack:spec.rearTrack)*.5);
  }
  vehicleContact(body,paint,0);
  assert.equal(take().length,1,'one ambient pass at low detail');
  vehicleContact({...body,towZ:.28},paint,2);
  assert.equal(take().length,0,'no tyre contacts under lifted vehicles');
  for(const lamp of [null,{hx:body.x+4,hy:body.y,height:9}]){
   vehicleCast(body,paint,-1.4,0,lamp,.32,true);
   const [outer,core,inner]=take();
   assert.ok(area(outer)>area(core)&&area(core)>area(inner));
   const extent=core.map(p=>p[0]-body.x);
   assert.ok(-Math.min(...extent)>Math.max(...extent),'cast away from light '+spec.id+' '+i);
  }
  poses++;
 }
}
for(const [kind,length,width,height,count] of [
 ['cycle',1.8,.65,1.75,2],['motorcycle',2.2,.8,1.25,2],['quad',2.5,1.5,1.5,4],
 ['tow',8,2.4,2.5,4],['trailer',4,2.55,3.5,6],['trailer',2.7,2.1,1.65,2]
]){
 const b=shadowBody({x:600,y:20,a:.8,length,width,height},null,kind);
 vehicleContact(b,paint,2);
 const layers=take();
 assert.equal(layers.length,5+count*2);
 for(const [x,y,z] of layers.flat())near(z,E.practiceElevation(x,y)+.012);
 vehicleCast(b,paint,0,0,null,0,true);
 assert.equal(take().length,0,'no sunlight pass at night');
}
console.log('PASS vehicle contact, tracks, directional and point shadows, hill, lifted load, low detail and specialty chassis ('+poses+' authored poses)');
