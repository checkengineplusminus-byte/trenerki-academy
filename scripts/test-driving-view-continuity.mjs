// Exercise the production camera and depth pass without loading the whole world.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../public/academy/driving-'+file,import.meta.url),'utf8');
const html=read('world.html'),engine=read('world-engine.js');
function part(source,from,to){
 const start=source.indexOf(from),end=source.indexOf(to,start);
 assert.ok(start>=0&&end>start,from);
 return source.slice(start,end);
}
const E=new Function('mod','clamp',
 part(engine,' function gaitFoot(',' function pedestrianPose(')+';return {gaitFoot,gaitJoint};'
)((v,d)=>((v%d)+d)%d,(x,a,b)=>Math.max(a,Math.min(x,b)));
const helpers=['sceneRange','sceneOccluders','terrainTileVisible'];
const first=Math.min(...helpers.map(name=>html.indexOf(' function '+name+'(')));
assert.ok(first>=0,'scene visibility helpers');
const cameraCode=part(html,' function chaseCamera(',' // Batch the road surface')+
 part(html,' function wallBehindPlayer(',' // In a slow queue')+
 html.slice(first,html.indexOf(' function distanceOpacity('))+
 part(html,' function distanceOpacity(',' // A single small');
const setup=new Function('pressure',cameraCode+
 ';return {chaseCamera,wallBehindPlayer,sceneRange,sceneOccluders,terrainTileVisible,distanceOpacity};');
const {citizenMesh,citizenProjectedFaces,citizenOccluderFaces,citizenRaster}=new Function('E',
 part(html,' function citizenHash(',' function uniqueCitizens(')+
 part(html,' function citizenMesh(',' function estateBenchMesh(')+
 ';return {citizenMesh,citizenProjectedFaces,citizenOccluderFaces,citizenRaster};')(E);
const {chaseCamera,wallBehindPlayer,sceneOccluders,terrainTileVisible}=setup(0);

// A camera cutaway must be identical in the colour and depth passes. The
// same wall in front of the player must still block an ordinary pedestrian.
const pose={x:0,y:0},person={x:9,y:1.5,a:0,id:'resident',role:'adult'};
const cutaway={x:-5,y:0,a:0,length:2,width:11,height:10,occluderKind:'building'};
for(const [w,h,mobile] of [[390,844,true],[1366,768,false]]){
 const view=chaseCamera(0,0,0,w,h,1,{},0,mobile),raw=[];
 assert.ok(wallBehindPlayer(view.eye,pose,-6,-5.5,2,11,10));
 citizenMesh(person,0,view.scaleAt(person.x,person.y),view.viewDepth,
  (points,color)=>raw.push({points,color}),c=>c,1);
 const faces=citizenProjectedFaces(raw,view);
 const pixels=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h);
 function visiblePixels(bodies){
  const blockers=citizenProjectedFaces(citizenOccluderFaces(person,bodies,view),view);
  citizenRaster([...blockers,...faces],{x:0,y:0,w,h},w,h,pixels,depth);
  let count=0;
  for(let i=3;i<pixels.length;i+=4)if(pixels[i])count++;
  return count;
 }
 const unblocked=visiblePixels([]);
 assert.ok(unblocked>0);
 assert.equal(visiblePixels([cutaway]),0,'reproduce the stale wall mask');
 assert.equal(visiblePixels(sceneOccluders([cutaway],view.eye,pose)),unblocked,'camera cutaway reveals the walker');
 assert.equal(visiblePixels(sceneOccluders([{...cutaway,x:4}],view.eye,pose)),0,'foreground wall remains solid');
}

// Measure from the player, independent of the camera focus. At 126 m
// the old pressure cap could erase a visible walker on a phone.
const d=Math.hypot(126-pose.x,pose.y);
for(const type of ['pedestrian','car']){
 const alphas=[0,1,2].map(pressure=>{
  const {sceneRange,distanceOpacity}=setup(pressure);
  return distanceOpacity(d,sceneRange(type),0);
 });
 assert.ok(alphas[0]>.5,type+' visible at 126 metres');
 assert.ok(alphas.every(a=>a===alphas[0]),type+' opacity stable when render pressure changes');
}

// The centre of this 25 m tile crosses the near plane as the camera turns.
// The tree on the far side stays in frame throughout the turn.
for(const yaw of [0,.075,.15,.225,.3]){
 const view=chaseCamera(18,8,yaw,1280,760,4,{},0,false);
 if(yaw===0)assert.ok(view.viewDepth(12.5,12.5)<view.near);
 if(yaw===.3)assert.ok(view.viewDepth(12.5,12.5)>view.near);
 const [x,y]=view.project(22,12);
 assert.ok(x>0&&x<view.width&&y>0&&y<view.height);
 assert.ok(terrainTileVisible(view,0,0,view.radius),'retain the partially visible tile at yaw '+yaw);
 assert.ok(!terrainTileVisible(view,1000,0,view.radius),'reject distant tiles');
}
console.log('PASS camera cutaway and solid wall masks, distant actor opacity, five near-plane terrain views');
