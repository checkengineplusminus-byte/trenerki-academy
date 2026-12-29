// Real fixed-step vehicle integration. The test sets a pose on the dry
// circuit and then only operates the pedals and steering controls.
import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),B=E.defaultVehicle;
const dry=E.raceTrack.roads.find((r,i)=>i>100&&!r.feature.raceWet&&r.len>14);
const angle=x=>E.ang(x-dry.a),degrees=x=>(x*180/Math.PI).toFixed(2);
function vehicle(index=B,speed=15,weather=1){
 const g=E.fresh(index);
 Object.assign(g,E.lane(dry,1,dry.len*.36,0),{a:dry.a,v:speed,worldT:100,turnHelp:false,weather:{grip:weather}});
 if(E.vehicle(index).trailer)E.restoreTrailer(g,{});
 return g;
}
const input=side=>({left:side<0,right:side>0});
function tick(g,keys,dt=.025){
 const old={x:g.x,y:g.y,a:g.a};
 E.step(g,keys,dt,false);
 const distance=Math.hypot(g.x-old.x,g.y-old.y);
 assert.ok([g.x,g.y,g.a,g.v,g.visualSteering].every(Number.isFinite));
 assert.ok(!g.done&&!g.accident);
 assert.ok(Math.abs(E.ang(g.a-old.a))<=dt*3.4,'bounded body yaw');
 assert.ok(Math.abs(g.driftSlip||0)<=.95&&Math.abs(g.visualSteering)<=1);
 return {angle:angle(Math.atan2(g.y-old.y,g.x-old.x)),distance};
}
function slide({index=B,side=1,dt=.025,weather=1,touch=false,speed=15,seconds=.60,handbrake=true}={}){
 const g=vehicle(index,speed,weather);
 let path,peak=0;
 for(let i=0;i<Math.round(seconds/dt);i++){
  path=tick(g,{gas:true,handbrake,...input(side),touchSteerStart:touch&&i===0},dt);
  assert.ok(path.distance<=Math.abs(speed)*dt+.00001||!handbrake);
  peak=Math.max(peak,Math.abs(g.driftSlip||0));
 }
 return {g,path,peak,heading:side*angle(g.a),course:side*path.angle};
}
function unwind(g,side,counter){
 let early;
 for(let i=0;i<65;i++){
  tick(g,{gas:true,...input(counter&&i<12?-side:0)});
  if(i===8)early=Math.abs(g.driftSlip||0);
 }
 assert.equal(g.driftSlip,0);assert.equal(g.driftYaw,0);
 return early;
}
const dryRun=slide(),normal=slide({handbrake:false});
assert.ok(dryRun.heading>.45&&dryRun.heading>3*normal.heading);
assert.ok(dryRun.course>0&&dryRun.course<dryRun.heading-.23,'momentum leads tail-out rotation');
assert.ok(Math.abs(normal.heading-normal.course)<.06);
assert.ok(dryRun.g.v>8&&dryRun.g.v<15);
assert.ok(slide({seconds:1.20}).heading>1.1,'sustained pull rotates a car through a corner');
const wetRun=slide({weather:.72});
assert.ok(wetRun.peak>dryRun.peak);
assert.equal(E.impactEffects(wetRun.g).skids.length,0,'no dry rubber marks in rain');
const marks=E.impactEffects(dryRun.g).skids;
assert.ok(marks.length>=4&&marks.length<=72&&marks.length%2===0);
for(let i=2;i<marks.length;i++)assert.equal(marks[i-2].ex,marks[i].x);
assert.equal(E.impactEffects(dryRun.g,dryRun.g.worldT+20).skids.length,0);
assert.equal(E.impactEffects(JSON.parse(JSON.stringify(dryRun.g))).skids.length,0);
let samples=0;
for(const [index,v] of E.R.vehicles.entries())for(const side of [-1,1]){
 const isCar=v.type==='motorcar'&&!v.trailer;
 const {g,heading,course,peak}=slide({index,side});
 if(!isCar){
  assert.equal(peak,0,v.cat+' does not use solo car rear-lock dynamics');
 }else{
  assert.ok(heading>.35&&course<heading-.16,v.label+' tail-out turn');
  assert.ok(g.driftSlip*side>.15&&g.handbrake&&g.braking);
  const corrected=unwind({...g},side,true),coasting=unwind({...g},side,false);
  assert.ok(corrected<coasting,'countersteer speeds up recovery');
 }
 samples++;
}
for(const dt of [.01,.025,.05])for(const touch of [false,true]){
 const left=slide({side:-1,dt,touch}),right=slide({side:1,dt,touch});
 assert.ok(Math.abs(right.heading-left.heading)<1e-6,'consistent left and right response');
 assert.ok(Math.abs(right.heading-slide({dt:.025,touch}).heading)<.06,'fixed step stability');
}
for(const speed of [0,2,-3.2,4]){
 const {g,peak}=slide({speed});
 assert.equal(peak,0);assert.equal(g.v,0);assert.equal(g.steering,0);
}
// Keep steering after releasing the handbrake. A binary transition
// back to the rolling axle used to kick the velocity direction sideways.
for(const speed of [8,14,21]){
 const g=vehicle(B,speed);
 let direction=0,turn=0;
 for(let i=0;i<100;i++){
  const path=tick(g,{gas:true,right:i<=70,handbrake:i>=14&&i<33});
  assert.ok(Math.abs(E.ang(path.angle-direction))<.09,'no lateral jump after the skid');
  assert.ok(Math.abs(g.visualSteering-turn)<=.20001,'front wheels slew progressively');
  direction=path.angle;turn=g.visualSteering;
 }
}
const straight=slide({side:0});
assert.equal(straight.peak,0);assert.ok(Math.abs(angle(straight.g.a))<1e-8);
for(const dir of [1,-1]){
 const g=vehicle(B,dir*2),v=E.vehicle(B);
 for(let i=0;i<16;i++){
  const before=E.combinationWheels(g,v),a=g.a;
  tick(g,{right:true,gas:dir>0,reverse:dir<0});
  const after=E.combinationWheels(g,v),mid=a+.5*E.ang(g.a-a);
  for(const j of [0,1]){
   const slide=(after[j].x-before[j].x)*Math.sin(mid)-(after[j].y-before[j].y)*Math.cos(mid);
   assert.ok(Math.abs(slide)<1e-8,'rear tyres roll along the tangent while parking');
  }
 }
}
const impacted=slide().g;
const v=impacted.v,slip=impacted.driftSlip;
const record=E.impactRecord({...impacted,x:0,y:0,a:0,length:4.5,width:1.8},{x:0,y:-1.79,a:0,v:0,length:4.5,width:1.8});
assert.ok(Math.abs(record.normal-v*Math.sin(slip))<1e-6,'side impact carries lateral velocity');
assert.ok(E.startAccident(impacted,{x:impacted.x,y:impacted.y,a:impacted.a},()=>.35));
assert.equal(impacted.driftSlip,0);assert.equal(impacted.driftYaw,0);
const swap=slide().g;
assert.ok(E.switchVehicle(swap,E.R.vehicles.findIndex(v=>v.cat==='A')));
assert.equal(swap.driftSlip,0);assert.equal(swap.driftYaw,0);
console.log('PASS',samples,'vehicle/direction cases, repeatable rear-lock slide, countersteer, tyre tracks and impact.');
console.log('54 km/h, 0.60 s pull · body',degrees(dryRun.heading),'° · velocity',degrees(dryRun.course),'° · peak slip',degrees(dryRun.peak),'°');
// Both turns at a real regional junction. Measure how gently the steering
// input picks up and unloads, with the turn guide supplying the tangent.
const r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(r=>!r.oneway).length>=4);
for(const side of [-1,1]){
 const g=E.fresh(B);Object.assign(g,E.lane(r,1,r.len-13),{a:r.a,v:4});
 E.signal(g,side);const guide=E.junctionPreview(g)[0];assert.ok(guide);
 let peak=0,rate=0,steering=0;
 for(let i=0;i<500;i++){
  g.v=4;const a=g.a;
  tick(g,{gas:true,...input(i<4?side:0)});
  const yaw=E.ang(g.a-a)/.025;
  peak=Math.max(peak,Math.abs(yaw-rate)/.025);rate=yaw;
  steering=Math.max(steering,g.visualSteering*side);
  assert.ok(!g.off);
  if(!g.turnAssist)break;
 }
 assert.equal(E.locate(g.x,g.y,g.a).r.id,guide.outRoad);
 assert.ok(steering>.35&&peak<2.1,'progressive assisted steering');
 console.log('PASS side',side,'peak angular acceleration',peak.toFixed(2),'rad/s²');
}
