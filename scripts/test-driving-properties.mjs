import assert from 'node:assert/strict';
import fs from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const start=performance.now(),E=worldEngine({population:false}),B=E.defaultVehicle;
const residential=[...E.urbanSites,...E.frontages].filter(s=>['home','farmstead','village','estate','centre','panel-estate'].includes(s.kind)).flatMap(s=>s.buildings.filter(b=>['gable','apartments'].includes(b.shape)));
assert.equal(E.inaccessibleHomes.length,0,'every authored residential building needs a physical approach');
assert.equal(E.homeAccesses.length,residential.length);
assert.ok(E.homeAccesses.length>=5000);
const report={properties:0,segments:0,physicsSamples:0,reverseSamples:0,blocked:0,manholeAngles:0,fullDrives:0,streetTurns:0};
const buildings=[...new Set([...E.urbanSites,...E.frontages].flatMap(s=>s.buildings).concat(E.wierzbicaKiosk))].filter(b=>b.shape!=='container');
const addresses=new Set(buildings.map(b=>b.houseNumber));
assert.equal(addresses.size,buildings.length,'every permanent building has a unique address');
for(const b of buildings){assert.match(b.houseNumber,/^[1-9][0-9]{0,3}[A-Z]*$/);assert.ok(parseInt(b.houseNumber,10)<=1000);}
for(const h of E.homeAccesses){
 assert.equal(h.address,h.building.houseNumber);
 const road=E.roads[h.road],seg=h.segments[0],side=Math.sign(E.projection(road,seg.B.x,seg.B.y).side)||1;
 const apron=E.homeAccessMesh(h,seg,.15);
 if(road.feature.homeDrive&&seg.dx*road.dx+seg.dy*road.dy>.9999){
  // This road ends inside the property. A continuation covers both
  // sides of its centreline and must begin at the finite end of the road.
  const points=apron.map(([x,y])=>E.projection(road,x,y));
  assert.equal(points.length,4);
  const half=h.width/2+.15;
  for(const t of [road.len,E.projection(road,seg.B.x,seg.B.y).t]){
   for(const s of [-half,half])assert(points.some(p=>Math.abs(p.t-t)<1e-6&&Math.abs(p.side-s)<1e-6),
    'full-width continuation meets the driveway end and the front path');
  }
  assert(points.every(p=>p.t>=road.len-1e-6),'no overlap with the existing driveway');
 }else{
  for(const [x,y] of apron)assert.ok(side*E.projection(road,x,y).side>=road.width/2-1e-6,'rendered apron stays outside selected carriageway');
 }
}
const used=new Set();
for(const h of E.homeAccesses){
 assert.ok(!used.has(h.building));used.add(h.building);
 const r=E.roads[h.road],first=h.points[0],last=h.target;
 assert.ok(E.projection(r,first.x,first.y).dist<.001,'driveway joins an existing road');
 assert.ok(!r.motorway&&!r.expressway&&!r.ramp&&!r.feature.pedestrian);
 if(h.building.sourceModel==='panel-house'){assert.equal(h.width,7);assert.equal(h.parkingWidth,18);}
 else assert.ok(h.width>=4&&h.width<=4.5);
 assert.ok(h.length<240);
 assert.ok(E.roadsNear(last.x,last.y,35).filter(r=>!r.feature.parking&&!r.station&&!r.feature.closed&&!r.feature.pedestrian).every(r=>E.projection(r,last.x,last.y).dist>=r.width/2+2.69),'stopping area must not obstruct a public road');
 assert.ok(E.gpsSiteTarget(h.site,B),'GPS can reach the property entrance');
 const b=h.building;
 assert.ok(Math.hypot(last.x-Math.max(b.x,Math.min(last.x,b.x+b.w)),last.y-Math.max(b.y,Math.min(last.y,b.y+b.h)))>=5.49);
 for(const seg of h.segments){
  for(const [x,y] of E.homeAccessMesh(h,seg))assert.ok(E.propertySegmentClear({x,y},{x,y},null,.01),"flared entrance must clear buildings and water");
  assert.ok(E.propertySegmentClear(seg.A,seg.B,null),'car-width corridor clears every building and water');
  const a=Math.atan2(seg.dy,seg.dx);
  for(const f of [.2,.5,.8])for(const reverse of [false,true]){
   const p=E.lane(seg,1,seg.len*f,0),g=E.fresh(B);
   Object.assign(g,p,{a,v:reverse?-1:1,turnHelp:false,roadQuiz:null});
   const loc=E.drivableLocation(g);assert.ok(loc,'continuous drivable property surface');
   E.step(g,reverse?{reverse:true}:{gas:true},.025,false);
   assert.equal(g.off,false,'property approach must not incur an off-road penalty');
   assert.ok(Math.hypot(g.x-p.x,g.y-p.y)>.005,'car can move on the actual approach');
   assert.ok(!g.propertyWarning,'building collision must not block the designed corridor');
   assert.ok(!g.events.some(e=>/Zjazd z jezdni/.test(e.msg)));
   report.physicsSamples++;if(reverse)report.reverseSamples++;
  }
  report.segments++;
 }
 // Side parking bays leave the centre of the path unobstructed.
 for(const p of E.parkedCars.filter(p=>p.site===h.site))assert.ok(h.segments.every(s=>E.projection(s,p.x,p.y).dist>3),'household parking must clear the driveway');
 report.properties++;
}
// 64 complete, continuous forward approaches and reverse exits with real physics.
const cases=E.homeAccesses.filter(h=>h.segments.length===1&&h.length>12&&h.length<80);
for(let i=0;i<64;i++){
 const h=cases[Math.floor(i*cases.length/64)],s=h.segments[0],a=Math.atan2(s.dy,s.dx),g=E.fresh(B);
 Object.assign(g,{...s.A,a,v:0,turnHelp:false,roadQuiz:null});
 for(let n=0;n<1400&&E.projection(s,g.x,g.y).u<s.len-.45;n++){
  const at=E.projection(s,g.x,g.y).u;E.step(g,{gas:at<s.len-2,brake:at>=s.len-2},.05,false);
  if(g.v<.03&&at>s.len-2)break;
  assert.ok(!g.off&&!g.propertyWarning&&!g.done,'continuous forward approach');
 }
 assert.ok(E.projection(s,g.x,g.y).u>s.len-2.2,'reach stopping area');
 g.v=0;
 for(let n=0;n<1500&&E.projection(s,g.x,g.y).u>1;n++){
  E.step(g,{reverse:true},.05,false);assert.ok(!g.off&&!g.propertyWarning&&!g.done,'continuous reverse exit');
 }
 assert.ok(E.projection(s,g.x,g.y).u<=1,'return to the road');report.fullDrives++;
 // Continuing toward the house must stop against a solid wall.
 const b=h.building,wall=h.building.frontFace===0?{x:b.x+b.w/2,y:b.y}:h.building.frontFace===1?{x:b.x+b.w,y:b.y+b.h/2}:h.building.frontFace===2?{x:b.x+b.w/2,y:b.y+b.h}:{x:b.x,y:b.y+b.h/2};
 const heading=Math.atan2(wall.y-h.target.y,wall.x-h.target.x);
 Object.assign(g,{x:wall.x-Math.cos(heading)*2.3,y:wall.y-Math.sin(heading)*2.3,a:heading,v:2});
 for(let n=0;n<8&&!g.propertyWarning;n++)E.step(g,{gas:true},.05,false);
 assert.ok(g.propertyWarning,'wall collision prevents driving through the house');assert.equal(g.v,0);report.blocked++;
}
// A steering controller presses the actual pedals and left/right keys through
// 64 street-to-driveway turns, with the normal turning assistance enabled.
{
// Keep the exact 64 original approaches and exercise the added estates separately.
const approaches=E.homeAccesses.filter(h=>{const r=E.roads[h.road];return r.len>35&&h.entryU>14&&h.entryU<r.len-14&&h.length>14&&!r.feature.homeDrive});
const list=approaches.filter(h=>!h.parkingBays),added=approaches.filter(h=>h.parkingBays);let passed=0,fail=[];
for(let i=0;i<64+added.length;i++){
 const h=i<64?list[Math.floor(i*list.length/64)]:added[i-64],r=E.roads[h.road],dir=i%2?1:-1,heading=E.direct(r,dir).a,d=dir===1?h.entryU:r.len-h.entryU,start=E.lane(r,dir,d-11),s=h.segments[0],end=E.lane(s,1,Math.min(9,s.len),0),points=[];
 const c1={x:start.x+Math.cos(heading)*6,y:start.y+Math.sin(heading)*6},c2={x:end.x-s.dx*6,y:end.y-s.dy*6};
 for(let j=0;j<=60;j++){const t=j/60,k=1-t;points.push({x:k*k*k*start.x+3*k*k*t*c1.x+3*k*t*t*c2.x+t*t*t*end.x,y:k*k*k*start.y+3*k*k*t*c1.y+3*k*t*t*c2.y+t*t*t*end.y});}
 const target=h.parkingBays?s.B:h.target;
 for(let j=1;j<=Math.ceil(Math.hypot(target.x-end.x,target.y-end.y)/.3);j++){const steps=Math.ceil(Math.hypot(target.x-end.x,target.y-end.y)/.3),t=j/steps;points.push({x:end.x+(target.x-end.x)*t,y:end.y+(target.y-end.y)*t});}const g=E.fresh();Object.assign(g,start,{a:heading,v:1,turnHelp:true,roadQuiz:null});let cursor=0,reason=null;
 for(let n=0;n<1600;n++){
  let nearest=cursor,best=Infinity;for(let j=cursor;j<Math.min(points.length,cursor+16);j++){const dd=Math.hypot(points[j].x-g.x,points[j].y-g.y);if(dd<best){best=dd;nearest=j;}}cursor=nearest;
  let j=cursor;while(j<points.length-1&&Math.hypot(points[j].x-g.x,points[j].y-g.y)<2.1)j++;
  const p=points[j],err=E.ang(Math.atan2(p.y-g.y,p.x-g.x)-g.a);E.step(g,{left:err<-.025,right:err>.025,gas:g.v<2.15,brake:g.v>2.3},.05,false);
  if(g.off||g.done||g.propertyWarning){reason=g.off?'off':g.propertyWarning||'done';break;}
  if(Math.hypot(g.x-target.x,g.y-target.y)<2.2){passed++;break;}
  if(n===1599)reason='timeout';
 }if(reason)fail.push({i,id:h.id,reason});
}

assert.deepEqual(fail,[],"normal street turns must reach the driveway");assert.equal(passed,64+added.length);report.streetTurns=passed;
}
// A checkpoint from the old non-solid scenery must be able to leave a building.
{
 const h=E.homeAccesses[0],b=h.building,g=E.fresh(B);
 Object.assign(g,{x:b.x+b.w/2,y:b.y+b.h/2,a:0,v:1,roadQuiz:null,turnHelp:false});
 const before=g.x;E.step(g,{gas:true},.05,false);assert.ok(g.x>before,'old checkpoint overlapping a building can recover');
}
for(let i=0;i<64;i++)for(const kind of ['manhole','drain']){
 const a=i*Math.PI/32,d={kind,x:100,y:200,a},mesh=E.roadSurfaceMesh(d);
 for(const layer of mesh)for(const [x,y] of layer.points){
  const dx=x-d.x,dy=y-d.y,u=dx*Math.cos(a)+dy*Math.sin(a),v=-dx*Math.sin(a)+dy*Math.cos(a);
  assert.ok(kind==='manhole'?Math.hypot(u,v)<=.350001:Math.abs(u)<=.250001&&Math.abs(v)<=.150001,'cover decoration cannot exceed its physical footprint');
 }
 report.manholeAngles++;
}
assert.ok(!/urbanBuilding\(\{x:x\+4,y:y\+4/.test(fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8')),'no inaccessible decorative houses');
console.log('PASS property access and metre-scale surface details',JSON.stringify({...report,seconds:Math.round((performance.now()-start)/1000)}));
