import assert from 'node:assert/strict';
import fs from 'node:fs';
const E=new Function(fs.readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8')+';return worldEngine({population:false})')();
const trailers=E.R.vehicles.map((v,index)=>({v,index})).filter(({v})=>v.trailer);
let samples=0,jackknifes=0;
for(const {v,index} of trailers){
 const c=E.trailerGeometry(v);assert.ok(c.towLength>3&&c.bodyLength>2&&c.axleDistance>1);
 for(const side of [-1,1]){
  const radius=16;let previous={x:0,y:0,a:0},state=null;
  for(let i=1;i<=240;i++){
   const a=side*i*Math.PI/2/240,current={x:radius*Math.sin(Math.abs(a)),y:side*radius*(1-Math.cos(a)),a};
   state=E.trailerStep(previous,current,v,state);assert.equal(state.blocked,false,v.cat+' forward curve');
   const bodies=E.combinationBodies(current,v,state),tail=bodies[1];
   assert.ok(Math.abs(Math.hypot(tail.hitch.x-tail.axle.x,tail.hitch.y-tail.axle.y)-c.axleDistance)<1e-8,'constant drawbar to axle');
   assert.ok(!E.npcContact(bodies[0],tail),'no self intersection on normal curve');
   previous=current;samples++;
  }
  assert.ok(E.ang(previous.a-state.angle)*side>.05,v.cat+' trailer lags a real turn');
  const bodies=E.combinationBodies(previous,v,state),centre={x:0,y:side*radius};
  assert.ok(Math.hypot(bodies[1].axle.x-centre.x,bodies[1].axle.y-centre.y)<Math.hypot(bodies[0].x-centre.x,bodies[0].y-centre.y),'trailer cuts inside towing path');
  let pose={x:0,y:0,a:0},reverse={key:c.key,angle:side*.15},grew=false,blocked=false;
  for(let i=0;i<300;i++){
   const next={x:pose.x-.05,y:0,a:0},s=E.trailerStep(pose,next,v,reverse);
   if(s.blocked){blocked=true;jackknifes++;break;}
   assert.ok(Math.abs(s.angle)>=Math.abs(reverse.angle)-1e-9,'reverse increases initial hitch error');
   grew ||=Math.abs(s.angle)>.3;reverse=s;pose=next;samples++;
  }
  assert.ok(grew&&blocked,v.cat+' reverse jackknife is detected');
  const old=reverse.angle;for(let i=0;i<100;i++)reverse=E.trailerStep(pose,pose,v,reverse);assert.ok(Math.abs(E.ang(reverse.angle-old))<1e-9,'stationary trailer never snaps straight');
  for(let i=0;i<400;i++){const next={x:pose.x+.05,y:0,a:0};reverse=E.trailerStep(pose,next,v,reverse);assert.equal(reverse.blocked,false,'driving forward lets driver recover');pose=next;}
  assert.ok(Math.abs(reverse.angle)<.03,v.cat+' forward recovery');
 }
 const r=E.roads.find(r=>!r.urban&&!r.oneway&&!r.station&&r.len>1500&&r.width>8),g=E.fresh(index);
 Object.assign(g,E.lane(r,1,r.len/2),{a:r.a,practiceExamInside:true,turnHelp:false});
 E.restoreTrailer(g,null);for(let i=0;i<40;i++)E.step(g,{reverse:true,left:true},.025,false);
 assert.ok(g.v<0,'actual reverse input moves backwards');assert.ok(Math.abs(E.ang(g.a-g.trailerState.angle))>.02,'actual engine changes hitch angle');
 const before={...g.trailerState};const saved=JSON.parse(JSON.stringify(g));const restored=E.fresh(index);Object.assign(restored,{x:g.x,y:g.y,a:g.a});E.restoreTrailer(restored,saved);assert.equal(restored.trailerState.angle,before.angle,'restored trailer keeps angle');
 const tail=E.playerBodies(g)[1];assert.ok(E.playerContact(g,{x:tail.x,y:tail.y},tail.a,1,.8),'tail has actual collision body');
 assert.equal(E.playerContact(g,E.orientedPoint(tail.x,tail.y,tail.a,0,tail.width+2),tail.a,.5,.5),false,'clear side space is not a collision');
 assert.equal(E.combinationWheels(g,v,g.trailerState).length,6,'rear axle included in contacts');
 const travelled=g.dist,fuel=g.fuel;assert.equal(E.switchVehicle(g,E.defaultVehicle),true);assert.equal(g.trailerState,null);assert.equal(g.dist,travelled);assert.equal(g.fuel,fuel);
}
// A late right-turn assist formerly folded the C+E body into its trailer
// and froze the trip instead of completing the available junction.
for(const [from,to,dir] of [[2235,341,1],[212,2518,-1]]){
 const index=E.R.vehicles.findIndex(v=>v.cat==='C+E'),r=E.roads[from],out=E.roads[to],g=E.fresh(index);
 Object.assign(g,E.lane(r,dir,r.len-4,r.width*.25-.44),{a:E.direct(r,dir).a-.085,v:10,weather:{grip:.68},worldT:100});
 let finished=false;
 for(let i=0;i<400;i++){
  const before={x:g.x,y:g.y};E.step(g,{gas:true,right:i<4},.025,false);
  assert.ok(!g.trailerState.blocked&&!g.off&&!g.done,'late assist keeps the articulated set moving safely');
  assert.ok(Math.hypot(g.x-before.x,g.y-before.y)<=g.v*.025+1e-6,'assist never teleports');
  assert.equal(E.combinationSelfContact(g,E.vehicle(index),g.trailerState),false,'assistant cannot overlap the cab and trailer');
  const p=E.projection(out,g.x,g.y);if(p.t>30&&Math.abs(E.ang(g.a-out.a))<.18){finished=true;break;}
 }
 assert.ok(finished,'late C+E turn reaches outgoing carriageway');
}
console.log('PASS articulated combinations:',JSON.stringify({categories:trailers.map(x=>x.v.cat),samples,jackknifes,checks:'left/right forward, reverse, recovery, stationary, hitch, collision, wheels, save, category switch'}));

 // Reproduce the D1+E first-step crash: a larger trailer overlapped pedestrian
 // 37 at the default spawn, before reverse/steer had actually moved it.
 {
  const Live=new Function(fs.readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8')+';return worldEngine()')();
  const index=Live.R.vehicles.findIndex(v=>v.cat==='D1+E'),base=Date.parse('2026-12-08T18:52:42Z')/1000;
  let denied=0,clear=0;
  for(const offset of [-300,-180,-90,-60,-40,-20,-10,-5,0,5,10,20,40,60,90,180,300]){
   const g=Live.fresh();g.worldT=base+offset;for(let i=0;i<60;i++)Live.advanceWorld(g,.05);
   const candidate={...g,index,trailerState:null},contacts=Live.playerContacts(g,Live.tramsNear(g,90),candidate);
   const before=JSON.stringify(g),changed=Live.switchVehicle(g,index);
   if(contacts.length){denied++;assert.equal(changed,false,'cannot spawn over a road user');assert.equal(JSON.stringify(g),before,'rejected switch preserves the entire game state');}
   else{clear++;assert.equal(changed,true);assert.equal(g.index,index);for(let i=0;i<40;i++)Live.step(g,{reverse:true,left:true},.025);assert.ok(!g.accident&&g.v<0&&Math.abs(Live.ang(g.a-g.trailerState.angle))>.02,'clear switch retains native physics');}
  }
  assert.equal(denied,3);assert.equal(clear,14);console.log('PASS prospective D1+E vehicle clearance: 3 blocked, 14 clear, 560 reverse steps');
 }
