// Test the real rig, including the handlebar contacts and stop transition.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const a=html.indexOf('  const riderLoads='),b=html.indexOf('  const authoredFallbackModels=',a);
assert.ok(a>0&&b>a);
const {riderLoad,motorRiderPose,drawMotorRider}=new Function(html.slice(a,b)+';return {riderLoad,motorRiderPose,drawMotorRider};')();
const seat=[-.31,0,.695],bar=[.365,.3075,.99];
const pose=(v,bank=0,steer=0,load=0,t=0)=>motorRiderPose(seat,bar,v,bank,steer,load,t);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const idle=pose(0),cruise=pose(12),left=pose(12,-.5,-.8),right=pose(12,.5,.8);
assert.ok(Math.abs(idle.limbs[0].foot[2]-.075)<1e-9&&idle.limbs[1].foot[2]>.35,'one boot planted and one on peg');
assert.ok(distance(idle.head,pose(0,0,0,0,.7).head)>.004,'breathing at rest');
assert.ok(cruise.limbs.every(l=>l.foot[2]>.35)&&pose(28).head[0]>cruise.head[0],'boots raised and torso tucks');
assert.ok(left.look<0&&right.look>0&&left.shoulder[1]<-.08&&right.shoulder[1]>.08,'look and lean into turn');
assert.ok(left.level>-.5&&left.level<0&&right.level<.5&&right.level>0,'partially level helmet');
assert.ok(pose(12,0,0,1).shoulder[0]>pose(12,0,0,-1).shoulder[0],'sit up on braking');
for(const end of [.12,1.67])assert.ok(distance(pose(end-.0001).limbs[0].foot,pose(end+.0001).limbs[0].foot)<1e-6,'smooth boot transition');
let cases=0;
for(const v of [0,1,5,12,26])for(const dir of [-1,0,1])for(const load of [-1,0,1]){
 const rider=pose(v,dir*Math.min(.72,v/20),dir,load,3.2);
 for(const limb of rider.limbs){
  assert.ok(Math.abs(distance(limb.root,limb.knee)-.43)<1e-6&&Math.abs(distance(limb.knee,limb.foot)-.43)<1e-6);
  assert.ok(Math.abs(distance(limb.sh,limb.elbow)-distance(limb.elbow,limb.hand))<1e-6);
  assert.ok(Math.abs(Math.hypot(limb.hand[0]-bar[0],limb.hand[1])-bar[1])<1e-6&&limb.hand[2]===bar[2]);
 }
 for(const near of [true,false]){
  let faces=0;
  drawMotorRider(rider,{pants:'#202020',cloth:'#607080'},pts=>{
   assert.ok(pts.length>=3&&pts.every(p=>p.length===3&&p.every(Number.isFinite)&&p[2]>-1e-8));faces++;
  },c=>c,1,near);
  assert.ok(faces>80&&faces<230,'bounded articulated geometry');cases++;
 }
}
const g={index:2,t:0,v:8};
assert.equal(riderLoad(g),0);
g.t=.05;g.v=8.15;
const load=riderLoad(g);
assert.ok(load>0&&load<1);assert.equal(riderLoad(g),load,'same-frame mirror must not integrate twice');
g.t=.20;g.v=7.4;
assert.ok(riderLoad(g)<0);g.index=1;assert.equal(riderLoad(g),0);
assert.deepEqual(Object.keys(g),['index','t','v'],'no gameplay state mutation');
console.log('PASS',cases,'motorcycle rider meshes, grip contacts, foot plant, gaze, braking and mirror consistency');
