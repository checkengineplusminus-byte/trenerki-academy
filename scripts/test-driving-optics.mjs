import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);assert(i>=0&&j>i);return html.slice(i,j);};
const chase=new Function(part(' function chaseCamera(',' function draw(elapsed=')+';return chaseCamera;')();
const probe=part(' function driveVisible(',' function asphaltSky(');
const {driveVisible,bodySunlight,streetReflection}=new Function(
 'streetMaterials','streetSurface','treeBends',probe+';return {driveVisible,bodySunlight,streetReflection};'
)({},(width,height)=>buf,null);
const E=worldEngine({population:false});
let joins=0,clips=0,reflections=0;
const screens=[[390,535,true],[852,330,true],[1366,768,false]];
for(const home of E.homeAccesses){
 const r=E.roads[home.road];if(!r.feature.homeDrive)continue;
 const seg=home.segments[0],area=E.homeAccessMesh(home,seg);
 assert.ok(area.length>=4);
 const q=area.map(([x,y])=>E.projection(seg,x,y));
 assert(q.every(p=>p.u>=r.len-.001),'do not paint across the junction');
 assert(Math.min(...q.map(p=>p.side))< -2&&Math.max(...q.map(p=>p.side))>2);
 assert(q.filter(p=>Math.abs(p.u-seg.len)<.001).length===2);
 joins++;
 for(const [w,h,m] of screens)for(const zoom of [0,2,4]){
  const c=chase(seg.B.x,seg.B.y,Math.atan2(seg.dy,seg.dx),w,h,zoom,E.vehicle(E.defaultVehicle),1,m);
  assert(driveVisible(c,home,seg));
  assert(c.groundPolygon(area).some(([x,y])=>x>=0&&x<w&&y>=0&&y<h));
  clips++;
 }
}
assert(joins>=72);
const block={x:7,y:0,length:3,width:6,height:12};
const sun=(x,y,c,s,b=block)=>bodySunlight(x,y,0,4.6,1.9,1.55,[b],c,s,1);
assert.equal(sun(0,0,1,0),0);
assert.equal(sun(0,0,-1,0),1);
assert.equal(sun(0,0,1,0,{...block,height:3}),1);
assert.equal(sun(7,-5,0,1),1-3/9);
assert.equal(sun(7,-5,0,1,{...block,length:4}),0);
assert.equal(sun(7,-5,0,-1),1);
assert(sun(0,3,1,0)>0&&sun(0,3,1,0)<1);
const noop=()=>{},batches=[];
let strokes=[],copies=[],verts=[];
const finite=(...p)=>assert(p.every(Number.isFinite));
const buf={canvas:{width:1,height:1},setTransform:finite,clearRect:finite,beginPath:noop,
 moveTo:(...p)=>{finite(...p);verts.push(p);},lineTo:(...p)=>{finite(...p);verts.push(p);},
 fillRect:finite,closePath:noop,fill:noop,stroke:()=>strokes.push(verts.at(-1))};
const ctx={canvas:{width:390},save:noop,restore:noop,drawImage:(image,...args)=>{
 finite(...args);assert(image.width<=365&&image.height<=365);copies.push(args);
}};
for(const [w,h,m] of screens)for(const zoom of [0,2,4])for(const a of [0,.6,1.4,-2]){
 const c=chase(200,100,a,w,h,zoom,E.vehicle(E.defaultVehicle),1,m);
 const x=200+Math.cos(a)*20,y=100+Math.sin(a)*20,z=8;
 const scene={wet:0,night:.83,buildings:[],crowns:[],lamps:[{x,y,hx:x,hy:y,height:z}],
  bodies:[],shade:v=>v,lean:m};
 copies=[];strokes=[];verts=[];
 streetReflection(ctx,c,scene);assert.equal(copies.length,0);
 scene.wet=1;c.snow=.82;streetReflection(ctx,c,scene);assert.equal(copies.length,0);
 c.snow=0;streetReflection(ctx,c,scene);
 assert.equal(strokes.length,1);assert(copies.length&&copies.length<200);
 // The reflection must meet the ray from the eye to the virtual light.
 const k=c.eye.z/(c.eye.z+z),p=c.project(c.eye.x+k*(x-c.eye.x),c.eye.y+k*(y-c.eye.y));
 assert(Math.hypot(p[0]-strokes[0][0],p[1]-strokes[0][1])<1e-6);
 scene.lamps=[];scene.bodies=[{x,y,a,occluderKind:'vehicle',height:1.55,length:4.6,width:1.9,part:'vehicle'}];
 scene.own='#d1d1d2';scene.buildings=[{x:x+6,y:y+5,w:11,h:8,height:10,shape:'gable'}];
 scene.crowns=[{x:x-3,y:y+3,radius:2,height:6}];
 verts=[];streetReflection(ctx,c,scene);assert(verts.length>=24);
 batches.push(copies.length/2);reflections++;
}
console.log('PASS driveway joins, clip views, sun occlusion, wet and snowy road mirrors',{joins,clips,reflections,maxBands:Math.max(...batches)});
