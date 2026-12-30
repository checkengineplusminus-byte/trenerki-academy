import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const E=require('../public/academy/driving-world-engine.js')({population:false});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf(' function mirrorDeadline('),html.indexOf(' function rearViewSample('));
const {mirrorDeadline,mirrorRoadSpan,mirrorBodyVisible}=new Function(code+';return {mirrorDeadline,mirrorRoadSpan,mirrorBodyVisible}')();
const scene=html.slice(html.indexOf(' function drawMirrors('),html.indexOf(' // Pinhole chase camera:'));
assert.ok(scene.includes('mirrorDeadline(')&&scene.indexOf('mirrorDeadline(')<scene.indexOf('for(const [id,side]'),'shared deadline for the two glasses');
assert.ok(!scene.includes('workMs*'),'the camera should not slow down as drawing gets expensive');
for(const hz of [12,20,24,30,40,50,60,90,120,144]){
 let previous=-Infinity,next=-Infinity;
 const stamps=[];
 for(let i=0;i<3*hz;i++){
  const stamp=1000*i/hz,result=mirrorDeadline(stamp,previous,next,i===0,true);
  if(result===null)continue;
  stamps.push(stamp);next=result;previous=stamp;
 }
 assert.equal(stamps.length,3*Math.min(30,hz),'live mirrors on '+hz+' Hz');
 for(let i=1;i<stamps.length;i++)assert.ok(stamps[i]-stamps[i-1]<1000/30+1000/hz+.51);
}
assert.equal(mirrorDeadline(110,100,133,false,true),null);
assert.ok(mirrorDeadline(110,100,133,true,true)>110,'a vehicle entering or leaving invalidates both mirrors immediately');
assert.ok(mirrorDeadline(1500,100,133,false,true)>1530,'one fresh sample after a pause, no accumulated backlog');
assert.ok(mirrorDeadline(136,100,166,false,true)>136,'restart from rest');
let visible=0,culled=0;
for(const a of [0,.51,1.57,3.14,4.4])for(const side of [-1,1]){
 const pose={x:216,y:63,a},m=E.sideMirror(pose,side,1.9,120,64);
 assert.equal(mirrorBodyVisible(m,pose,4.6,1.9),false,'the car body cannot consume the reflected lane');
 if(side===1)assert.ok(mirrorBodyVisible(m,pose,11.2,1.9),'a long coach can still show its rear quarter');
 for(let i=-40;i<=40;i+=3)for(let j=-36;j<=36;j+=7){
  const r={A:{x:pose.x+i,y:pose.y+j},dx:Math.sin(i+j),dy:Math.cos(i+j)};
  const clip=mirrorRoadSpan(r,m,0,75,6);
  if(!clip)culled++;
  for(const offset of [-6,-2,0,2,6])for(let u=0;u<75;u+=3){
   const p=E.lane(r,1,u,offset),q=m.project(p.x,p.y);
   if(!q||q[0]<0||q[0]>120||q[1]>64)continue;
   assert.ok(clip&&clip.lo<=u+.000001&&clip.hi>=u-.000001,'visible road, verge or pavement must not be culled');
   visible++;
  }
 }
}
assert.ok(culled>600&&visible>2000);
console.log('PASS synchronized mirror cadence at 10 display rates, parked restart, moving lane and vehicle bounds', {visible,culled});

// Rendering both mirrors after a busy junction should not leave the main
// image permanently blurred. Preserve the low-cost geometry until fully idle.
{
 const controller=html.slice(html.indexOf(' let constrained=false'),html.indexOf(' function adaptDrive('));
 const ratio=html.slice(html.indexOf(' function detailPixelRatio('),html.indexOf(' function resize(){',html.indexOf(' function detailPixelRatio(')));
 const run=new Function(controller+ratio+`
 let changes=0,quality=0,pressure=0,headroom=0,fastFrames=0;
 function resize(){changes++;}
 return (n,frame,work,small=true)=>{
  compactAuto=small;
  for(let i=0;i<n;i++)adaptWork(frame,work);
  const p=automaticPixelRatio(390,700,1,true,pressure,constrained&&!recoveredPixels);
  return [constrained,recoveredPixels,changes,Math.round(390*700*p*p)];
 };`)();
 assert.deepEqual(run(20,62,41),[true,false,1,208000]);
 assert.deepEqual(run(30,18,16),[true,false,1,208000]);
 assert.deepEqual(run(30,18,16),[true,true,2,320000]);
 assert.deepEqual(run(6,54,41),[true,true,2,320000]);
 assert.deepEqual(run(150,27,21),[true,true,2,320000]);
 assert.deepEqual(run(15,54,41),[true,false,3,208000]);
 assert.deepEqual(run(180,18,16,false),[true,false,3,208000]);
 assert.equal(run(180,16,7)[0],false);
 console.log('PASS compact pixel recovery, isolated stalls, persistent overload and full recovery');
}
