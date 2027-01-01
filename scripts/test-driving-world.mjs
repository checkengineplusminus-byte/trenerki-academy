import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../public/academy/driving-world-engine.js",import.meta.url),"utf8");
const html=fs.readFileSync(new URL("../public/academy/driving-world.html",import.meta.url),"utf8");

const E=new Function(source+"\nreturn worldEngine({population:false});")(),F=E.F;
// Balance tracks signed curvature, even when a turn crosses the angle wrap.
for(const cat of ["A","A1","A2","AM"])for(const dir of [-1,1])for(const speed of [0,1,3,5,8,12,16,20]){
 const bike=E.fresh(E.R.vehicles.findIndex(v=>v.cat===cat));
 bike.v=speed;bike.a=dir*(Math.PI-.001);bike.turnHelp=false;
 for(let i=0;i<6;i++)E.step(bike,{gas:speed>0,[dir>0?"right":"left"]:true},.025,false);
 const bank=bike.bikeBank;
 assert.ok(Number.isFinite(bank)&&Math.abs(bank)<=.72);
 if(!speed)assert.equal(bank,0);
 else assert.ok(dir*bank>0,JSON.stringify({cat,speed,dir,bank}));
 bike.v=0;
 for(let i=0;i<20;i++)E.step(bike,{},.025,false);
 assert.ok(Math.abs(bike.bikeBank)<.006);
}
console.log("PASS: 64 motorcycle banking, steering and stop scenarios.");
const B=E.defaultVehicle,AM=E.R.vehicles.findIndex(v=>v.cat==="AM"),C=E.R.vehicles.findIndex(v=>v.cat==="C");
assert.equal(E.SIZE,100000);
assert.equal(E.SIZE*E.SIZE/1e6,10000);
assert.ok(E.roads.length>=2600);
assert.ok(E.nodes.length>=1600);
assert.equal(E.stations.filter(s=>!s.roadside).length,22);
assert.equal(E.stations.length,122);
assert.equal(E.towns.length,12);
assert.equal(E.roundabouts.length,74);
assert.equal(E.parkingAreas.length,12);
assert.ok(E.crossings.length>=500);
assert.ok(E.forests.length>=10&&E.lakes.length>=3);
assert.ok(E.nodes.every(n=>n.x>=0&&n.y>=0&&n.x<=E.SIZE&&n.y<=E.SIZE));
const coverage=E.signCoverage();
assert.ok(Object.keys(coverage).length>=33);
for(const [code,c] of Object.entries(coverage))assert.ok(c.sites>=10,code+" needs at least ten distinct road segments");
assert.ok(!E.nodes.some(n=>n.edges.some(r=>r.motorway||r.expressway)&&n.edges.some(r=>!r.motorway&&!r.expressway&&!r.ramp)));
assert.equal(E.landAt(E.forests[0].x,E.forests[0].y),"forest");
assert.equal(E.landAt(E.lakes[0].x,E.lakes[0].y),"water");
const noon=E.daylight(new Date(2026,6,1,12,25)),night=E.daylight(new Date(2026,6,1,0,25));
assert.equal(noon.clock,"12:25");assert.equal(night.clock,"00:25");assert.ok(noon.level>.9&&night.night);
assert.ok(E.daylight(new Date(2026,0,1,16,30)).level<E.daylight(new Date(2026,6,1,16,30)).level);
const g=E.fresh(B),start=E.locate(g.x,g.y,g.a);
assert.ok(start&&!start.r.oneway);
assert.ok(start.side*start.dir>0);
const road=start.r;
// Use a surveyed rural carriageway for the physics-only braking and speed tests.
const testStraight=E.roads.find(r=>r.name==="Droga Północna"&&!r.urban&&!r.oneway&&r.len>1000);
const testStart={...E.lane(testStraight,1,100),a:testStraight.a};
const laneA=E.lane(road,1,road.len/2),laneB=E.lane(road,-1,road.len/2);
assert.ok(Math.hypot(laneA.x-laneB.x,laneA.y-laneB.y)>4);
assert.ok(E.locate(laneA.x,laneA.y,road.a).side>0);
assert.ok(E.locate(laneB.x,laneB.y,road.a+Math.PI).side<0);
const visited=new Set([road.A.id]),queue=[road.A];
for(let i=0;i<queue.length;i++)for(const r of queue[i].edges){const n=r.A===queue[i]?r.B:r.A;if(!visited.has(n.id)){visited.add(n.id);queue.push(n);}}
assert.equal(visited.size,E.nodes.length,"whole authored graph should be connected");
assert.equal(E.R.speedLimit({highway:"motorway"},E.vehicle(B)),140);
assert.equal(E.R.speedLimit({highway:"motorway"},E.vehicle(C)),80);
const city70={highway:"residential",training_zone:"urban",maxspeed:"70"},rural={highway:"secondary",training_zone:"rural"};
const T=E.R.vehicles.findIndex(v=>v.cat==="T"&&!v.trailer);
assert.ok(T>=0);
for(const v of E.R.vehicles){
 assert.ok(v.icon&&v.length>0);
 assert.equal(E.R.speedLimit({highway:"living_street",training_zone:"urban",maxspeed:"70"},v),20);
 if(v.type==="hgv"){assert.equal(E.R.speedLimit(city70,v),50);assert.equal(E.R.speedLimit(rural,v),70);}
 if(v.cat==="AM"){assert.equal(v.top,45);assert.equal(E.R.speedLimit(city70,v),45);assert.ok(E.R.access({highway:"motorway"},v).code);}
 if(v.type==="agricultural"){assert.equal(E.R.speedLimit(city70,v),40);assert.equal(E.R.speedLimit(rural,v),40);}
}
assert.equal(E.R.speedLimit(city70,E.vehicle(B)),70);
assert.equal(E.R.speedLimit({...city70,"maxspeed:backward":"30"},E.vehicle(B),true),30);
for(const index of E.R.vehicles.map((v,i)=>v.cat==="AM"?i:-1).filter(i=>i>=0)){
 const a=E.fresh(index);a.v=44.99/3.6;a.gasReady=true;a.gasHeld=false;
 for(let i=0;i<20;i++)E.step(a,{gas:true},.025,false);
 assert.ok(a.v*3.6<=45+1e-8,"AM construction cap also in manual gas mode");
}
assert.ok(E.R.access({highway:"motorway"},E.vehicle(AM)).code);
assert.ok(E.R.access({hgv:"no",highway:"residential"},E.vehicle(C)).code);
assert.ok(!E.locate(E.fresh(AM,false,"highway").x,E.fresh(AM,false,"highway").y,-Math.PI/2).r.motorway);
for(let i=0;i<160;i++)E.step(g,{gas:true},.025,false);
assert.ok(g.dist>10&&g.y<22450&&g.fuel<50);
const heading=g.a;for(let i=0;i<8;i++)E.step(g,{gas:true,right:true},.025,false);assert.ok(g.a!==heading);
E.signal(g,-1);assert.equal(g.signal,-1);assert.ok(E.blink(g));E.signal(g,-1);assert.equal(g.signal,0);
const timed=E.fresh(B);E.signal(timed,1);for(let i=0;i<199;i++)E.step(timed,{},.025,false);assert.equal(timed.signal,1);E.step(timed,{},.025,false);assert.equal(timed.signal,0);assert.ok(!E.blink(timed));
E.signal(timed,-1);for(let i=0;i<100;i++)E.advanceWorld(timed,.05);assert.equal(timed.signal,0);
const dual=E.fresh(B);dual.v=3;const baseHeading=dual.a;E.step(dual,{gas:true,right:true},.05,false);assert.ok(dual.v>3);assert.ok(E.ang(dual.a-baseHeading)>0);const heading2=dual.a;E.step(dual,{gas:true,left:true},.05,false);assert.ok(E.ang(dual.a-heading2)<0);
// Directionality is fixed in world space for every sign, not a billboard.
{
 const codes=new Set();
 for(const s of E.signs){
  assert.ok(E.signSiteClear(s),"unsafe sign "+s.code+" on "+s.r.id);
  const a=s.heading;assert.ok(Number.isFinite(a),s.code);
  if(!s.visualOnly){
   assert.ok(Math.abs(E.ang(a-E.direct(s.r,s.dir).a))<1e-8);
   assert.ok(Math.abs(E.projection(s.r,s.x,s.y).side*s.dir-(s.shoulderOffset??s.r.width/2+1.7))<.002);assert.ok(s.shoulderOffset>=s.r.width/2+1.69);
  }
  for(const [delta,face] of [[0,"front"],[Math.PI/2,"edge"],[Math.PI,"back"],[-Math.PI/2,"edge"]]){
   const yaw=a+delta,v=E.orientedPoint(s.x,s.y,yaw,-25,0),cam=E.cameraView(v.x,v.y,yaw,390,510,4.5),board=E.signBoardView(s,cam,yaw,true);
   assert.equal(board.face,face,s.code+" at "+delta);assert.ok(board.ux>0&&Number.isFinite(board.uy));
   assert.equal(E.signBoardView(s,cam,yaw,false).face,face);
  }
  codes.add(s.code);
 }
 assert.ok(codes.size>=53);
 const stop=E.signs.find(s=>s.code==="B-20"&&s.r.B.edges.some(r=>r!==s.r&&Math.abs(E.ang(r.a-s.r.a))>1));
 assert.ok(stop);
 const signal=E.signs.find(s=>s.code==="S-1");assert.ok(signal);
 for(const s of [stop,signal]){
  const n=E.direct(s.r,s.dir).to;
  const other=n.edges.find(r=>r!==s.r&&Math.abs(Math.sin(r.a-s.heading))>.9);
  if(other){const dir=other.B===n?1:-1,a=E.direct(other,dir).a,cam=E.cameraView(n.x,n.y,a,390,510,4.5);assert.equal(E.signBoardView(s,cam,a).face,"edge");}
 }
 const tram=E.signs.filter(s=>s.code==="D-17");
 assert.equal(tram.length,96);
 for(const s of tram){const line=E.tramLines[s.tramLine];assert.ok(s.visualOnly&&Math.abs(s.x-(line.x-s.dir*6.8))<1e-8);assert.equal(s.heading,s.dir*Math.PI/2);assert.ok(!E.signsAhead({r:s.r,dir:s.dir,u:s.r.len*.5},s.r.len).some(t=>t.code==="D-17"));}
 for(const stop of E.busStops){const r=E.roads[stop.road],geo=E.busStopGeometry(stop),p=geo.local(2,0),q=geo.local(0,-1);
  assert.ok(Math.abs(E.projection(r,geo.shelter.x,geo.shelter.y).side*stop.dir-r.width/2-3.7)<.002);
  assert.ok(Math.abs((p.x-geo.shelter.x)*Math.cos(geo.heading)+(p.y-geo.shelter.y)*Math.sin(geo.heading)-2)<1e-8);
  assert.ok(Math.abs(E.projection(r,q.x,q.y).side*stop.dir-(r.width/2+2.7))<.002);
 }
 for(const r of [E.roads.find(r=>r.oneway&&E.guideSpacing(r)>0&&r.len>1000),E.roads.find(r=>!r.oneway&&E.guideSpacing(r)>0&&r.len>1000)]){
  for(const side of [-1,1]){
   const post={road:r.id,side};
   assert.equal(E.guidePostView(post,r.a).color,side===1?"red":"white");
   assert.equal(E.guidePostView(post,r.a+Math.PI/2).color,null);
   assert.equal(E.guidePostView(post,r.a+Math.PI).color,r.oneway?null:side===1?"white":"red");
  }
 }
}
console.log("PASS: every sign's fixed world heading, front/back/edge in both views, correct right shoulder, tram platforms, oriented shelters and reflector sides.");
const signProbe=E.signs.find(s=>s.distance>12&&s.distance<s.r.len-12&&s.code==="D-6");assert.ok(signProbe);
const signLoc=d=>({r:signProbe.r,dir:signProbe.dir,u:signProbe.dir===1?d:signProbe.r.len-d});
assert.ok(E.signsAhead(signLoc(signProbe.distance-5)).some(s=>s.code==="D-6"&&Math.abs(s.ahead-5)<.001));
assert.ok(E.signsPassed(signLoc(signProbe.distance-1),signLoc(signProbe.distance+1)).some(s=>s.code==="D-6"));
assert.equal(E.signsPassed(signLoc(signProbe.distance+1),signLoc(signProbe.distance-1)).length,0);
assert.ok(E.signsAhead({...signLoc(signProbe.distance),dir:-signProbe.dir}).every(s=>s.dir===-signProbe.dir));
const pc=E.fresh(B);pc.mode="keyboard";pc.v=8;E.step(pc,{},.025,false);assert.ok(pc.braking&&Math.abs(pc.v-(8-3.5*.025))<1e-6);
E.step(pc,{brake:true},.025,false);assert.ok(pc.braking&&pc.v<7.9);
const touch=E.fresh(B);touch.v=8;E.step(touch,{},.025,false);assert.ok(touch.braking&&touch.v<8);
// Independent handbrake and true same-world overview projection.
{
 for(const dir of [1,-1])for(const mode of ["keyboard","touch"]){
  const hard=E.fresh(B),normal=E.fresh(B);hard.mode=normal.mode=mode;hard.v=normal.v=dir*8;
  const drive=dir===1?{gas:true}:{reverse:true};
  E.step(hard,{...drive,handbrake:true},.05,false);E.step(normal,{...drive,brake:true},.05,false);
  assert.ok(hard.handbrake&&hard.braking);assert.ok(Math.abs(hard.v)<Math.abs(normal.v));assert.ok(Math.sign(hard.v)===dir);
  for(let i=0;i<30;i++)E.step(hard,{...drive,handbrake:true},.05,false);
  assert.equal(hard.v,0);assert.ok(hard.handbrake);
  E.step(hard,drive,.05,false);assert.ok(!hard.handbrake&&Math.sign(hard.v)===dir);
 }
 const turn=E.fresh(B),normal=E.fresh(B);turn.v=normal.v=6;const a=turn.a;E.step(turn,{handbrake:true,right:true},.05,false);E.step(normal,{brake:true,right:true},.05,false);assert.ok(Math.abs(E.ang(turn.a-a))<Math.abs(E.ang(normal.a-a)));
 assert.ok(html.includes('data-key="handbrake"')&&html.includes('Space:"handbrake"'));assert.ok(html.includes('[data-key="gas"]{grid-column:1;grid-row:1;')&&html.includes('[data-key="handbrake"]{grid-column:1;grid-row:2;'));assert.ok(html.includes('[data-key="left"]{grid-column:4;grid-row:1}')&&html.includes('[data-key="right"]{grid-column:5;grid-row:1}'));assert.ok(/<div class="bar">[^\n]*id="tank"/.test(html)&&!/<div class="tools">[^\n]*id="tank"/.test(html));
 for(const [w,h] of [[280,350],[800,300],[1280,720]])for(const [x,y] of [[0,0],[100000,100000],[14002.25,22450]]){
  const full=E.drivingOverview(x,y,w,h,1,E.SIZE),local=E.drivingOverview(x,y,w,h,256,E.SIZE);
  assert.ok(full.project(0,0).every(v=>v>=0));const end=full.project(E.SIZE,E.SIZE);assert.ok(end[0]<=w&&end[1]<=h);
  const p=local.project(x,y);assert.ok(p[0]>=-.001&&p[0]<=w+.001&&p[1]>=-.001&&p[1]<=h+.001);assert.equal(local.scale/full.scale,256);
 }
}
console.log("PASS: separate strong handbrake, throttle priority, reverse, release and same-world full-map/local projection.");
// GPS uses real connected directed roads, not a straight-line waypoint.
{
 const origin=E.fresh(B),loc=E.locate(origin.x,origin.y,origin.a),station=E.stations[0];
 const target=E.gpsTarget(station.x,station.y,B,station.n),route=E.gpsPlan(loc,target,B);
 assert.ok(target&&route&&route.meters>0);assert.equal(target.station,station.n);assert.ok(E.roads[target.road].station&&target.gap<.01);
 assert.ok(route.legs.every(l=>E.gpsAllowed(E.roads[l.road],l.dir,B)&&l.meters>=0));
 for(let i=1;i<route.legs.length;i++){const a=route.legs[i-1],b=route.legs[i];assert.equal(E.direct(E.roads[a.road],a.dir).to.id,E.direct(E.roads[b.road],b.dir).from.id);}
 const last=route.legs.at(-1);assert.equal(last.road,target.road);assert.ok(Math.abs(last.end-(last.dir===1?target.u:E.roads[last.road].len-target.u))<.001);
 const guide=E.gpsProgress(route,loc);assert.ok(guide&&Math.abs(guide.remaining-route.meters)<.01&&guide.distance<=guide.remaining);
 const arrival=E.gpsProgress(route,{r:E.roads[last.road],dir:last.dir,u:target.u},route.legs.length-1);assert.equal(arrival.kind,"arrival");assert.equal(arrival.remaining,0);
 const other=E.roads.find(r=>!route.legs.some(l=>l.road===r.id)&&E.gpsAllowed(r,1,B));assert.equal(E.gpsProgress(route,{r:other,dir:1,u:other.len/2}),null);assert.ok(E.gpsPlan({r:other,dir:1,u:other.len/2},target,B));
 const one=E.roads.find(r=>r.oneway&&E.gpsAllowed(r,1,B));assert.ok(!E.gpsAllowed(one,-1,B));assert.equal(E.gpsPlan({r:one,dir:-1,u:one.len/2},target,B),null);
 const motorway=E.roads.find(r=>r.motorway);assert.ok(!E.gpsAllowed(motorway,1,AM));assert.equal(E.gpsTarget(-1,0,B),null);
 const farStation=E.stations.at(-1),far=E.gpsPlan(loc,E.gpsTarget(farStation.x,farStation.y,B,farStation.n),B);assert.ok(far&&far.meters>1000);
 const directTarget=E.gpsTarget(origin.x,origin.y-3,B);assert.ok(directTarget);
 const map=E.drivingOverview(origin.x,origin.y,390,510,16,E.SIZE),p=map.project(station.x,station.y),xy=map.unproject(...p);assert.ok(Math.hypot(xy[0]-station.x,xy[1]-station.y)<.00001);
 // A genuine left/right turn at a connected junction must produce the corresponding arrow.
 let turnCount=0;
 for(const r of E.roads){if(turnCount>=2)break;if(r.oneway||r.feature.roundabout||r.len<25)continue;
  const q=E.direct(r,1);if(q.to.edges.length<3)continue;
  for(const b of q.to.edges){if(b===r||b.feature.roundabout||b.len<20)continue;const dir=b.A===q.to?1:-1;if(!E.gpsAllowed(b,dir,B))continue;
   const delta=E.ang(E.direct(b,dir).a-q.a);if(Math.abs(delta)<.65||Math.abs(delta)>2.3)continue;
   const t={road:b.id,u:dir===1?10:b.len-10,label:b.name},p=E.gpsPlan({r,dir:1,u:r.len-10},t,B);
   if(!p||p.legs.length!==2)continue;const guide=E.gpsProgress(p,{r,dir:1,u:r.len-10});assert.equal(guide.kind,delta>0?"right":"left");assert.ok(Math.abs(guide.distance-10)<.001);turnCount++;if(turnCount>=2)break;
  }
 }
 assert.ok(turnCount>=2);
}
console.log("PASS: station snapping, legal directed connected GPS route, next-turn arrows, arrival, off-route replanning and map inverse projection.");
// Named destinations have real graph access, drivable marked bays and actual one-way links.
{
 const kinds=["market","mall","church","estate","playground","school","retail","clinic"];
 assert.equal(E.urbanSites.filter(s=>s.town!==null&&!s.home).length,96);assert.equal(new Set(E.urbanSites.map(s=>s.id)).size,E.urbanSites.length);
 const origin=E.fresh(B),loc=E.locate(origin.x,origin.y,origin.a);
 for(const town of E.towns){
  const sites=E.urbanSites.filter(s=>s.town===town.id&&!s.home);
  assert.equal(sites.length,8);assert.ok(kinds.every(k=>sites.some(s=>s.kind===(k==="church"&&[9,10].includes(town.id)?"community":k))));
  const streets=E.roads.filter(r=>r.feature.urbanConnector&&r.name.endsWith(" · "+town.name));
  assert.ok(streets.length>=8&&streets.every(r=>r.oneway&&!r.feature.parking&&E.gpsAllowed(r,1,B)&&!E.gpsAllowed(r,-1,B)));
  assert.ok(E.signs.some(s=>streets.includes(s.r)&&s.code==="D-3"));assert.ok(E.signs.some(s=>streets.includes(s.r)&&s.code==="B-2"));
  for(const site of sites){
   assert.ok(site.buildings.length>0&&site.spaces.length>=12);
   assert.equal(E.urbanParcelAt(site.x+100,site.y+100)?.id,site.id);
   const t=E.gpsSiteTarget(site.id,B);assert.ok(t&&t.site===site.id&&t.gap<.01&&E.roads[t.road].feature.siteAisle);
   const r=E.roads[t.road];
   for(const slot of site.spaces){assert.ok(E.projection(r,slot.x+slot.w/2,slot.y+slot.h/2).dist<r.width/2);assert.ok(E.locate(slot.x+slot.w/2,slot.y+slot.h/2,r.a)?.r.feature.siteAisle);}
   assert.ok(site.buildings.every(b=>b.x>=site.x&&b.y>=site.y&&b.x+b.w<=site.x+site.w&&b.y+b.h<=site.y+site.h&&b.height>0));
   const route=E.gpsPlan(loc,t,B);assert.ok(route&&route.legs.at(-1).road===t.road&&route.legs.every(l=>E.gpsAllowed(E.roads[l.road],l.dir,B)));
   if(site.oneway){const access=E.roads.filter(r=>r.feature.siteId===site.id&&!r.feature.siteAisle);assert.ok(access.length>=3&&access.every(r=>r.oneway));}
  }
 }
 assert.ok(E.parkedCars.length>=100);const car=E.parkedCars[0];assert.ok(E.parkedNear(car.x,car.y,2).some(p=>p.id===car.id));
 const crash=E.fresh(B);Object.assign(crash,{x:car.x,y:car.y,a:car.a,v:0});E.step(crash,{},.025,true);assert.ok(!crash.done&&E.accidentActive(crash)&&crash.events.some(e=>e.msg.includes("Kolizja")));
 const site=E.urbanSites[0],target=E.gpsSiteTarget(site.id,B),r=E.roads[target.road],free=E.fresh(B);Object.assign(free,E.lane(r,1,target.u,0));free.a=r.a;free.mode="keyboard";E.step(free,{gas:true},.025,true);assert.ok(!free.done&&!free.off);
 assert.equal(E.gpsSiteTarget(-1,B),null);
}
console.log("PASS: named urban destinations, drivable parking bays, parked-car collisions and directed street signs.");
// Regional world: all new destinations are reachable without a reset; rivers and beaches are physical terrain.
{
 const origin=E.fresh(B),loc=E.locate(origin.x,origin.y,origin.a);
 assert.equal(E.villages.length,12);assert.equal(E.bypasses.length,12);assert.equal(E.fastCorridors.length,2);
 assert.equal(E.rivers.length,2);assert.ok(E.bridgeSpans.length>39);assert.equal(E.urbanSites.filter(s=>s.kind==="centre").length,12);
 assert.equal(E.urbanSites.filter(s=>s.kind==="beach").length,6);
 for(const site of E.urbanSites.filter(s=>s.town===null)){
  const target=E.gpsSiteTarget(site.id,B);assert.ok(target&&target.gap<.02,site.label);
  const route=E.gpsPlan(loc,target,B);assert.ok(route&&route.legs.at(-1).road===target.road,site.label);
  assert.ok(route.legs.every(p=>E.gpsAllowed(E.roads[p.road],p.dir,B)));
 }
 for(const b of E.bridgeSpans){const r=E.roads[b.road];assert.ok(E.riverAt(b.x,b.y));assert.ok(b.end>b.start);assert.equal(E.landAt(b.x,b.y),"water");assert.ok(E.locate(b.x,b.y,r.a));}
 assert.equal(E.landAt(100,50000),"water");assert.equal(E.landAt(450,50000),"beach");
 assert.equal(E.coastRoutes.length,2);
 for(const c of E.coastRoutes){const rr=E.roads.filter(r=>r.name===c.name);assert.equal(rr.length,160);assert.equal(rr.reduce((sum,r)=>sum+r.len,0),56000);assert.ok(rr.every(r=>E.landAt((r.A.x+r.B.x)/2,(r.A.y+r.B.y)/2)==="beach"));const target=E.gpsRoadTarget(c.name,loc,B);assert.ok(target&&E.gpsPlan(loc,target,B));for(const r of rr){assert.ok(r.A.edges.length>=2&&r.B.edges.length>=2);}}
 assert.ok(E.nodes.filter(n=>n.edges.length===1).every(n=>n.edges[0].feature.deadend||n.edges[0].feature.homeDrive||Number.isInteger(n.edges[0].feature.practicePad)),"only signed cul-de-sacs, residential driveways or marked practice pads");
 assert.equal(E.landAt(E.airport.runway.x+500,E.airport.runway.y+20),"airport");
 assert.ok(!E.locate(E.airport.runway.x+500,E.airport.runway.y+20,0));
 for(const c of E.fastCorridors){const roads=E.roads.filter(r=>r.feature.fastLink===c.id);assert.equal(new Set(roads.map(r=>r.junctionParent??r.id)).size,6);assert.equal(new Set(roads.filter(r=>r.ramp).map(r=>r.junctionParent??r.id)).size,4);assert.ok(roads.every(r=>r.oneway));}
 for(const v of E.villages){assert.ok(E.busRoutes.some(r=>r.village===v.id&&r.name.startsWith("W")));assert.ok(E.busRoutes.some(r=>r.village===v.id&&r.name.startsWith("R")));}
 for(const stop of E.busStops){assert.ok(E.busStopsNear(stop.x,stop.y,5).some(s=>s.id===stop.id));assert.ok(stop.routes.length>0);assert.ok(E.signs.some(s=>s.code==="D-15"&&s.r.id===stop.road&&s.dir===stop.dir&&Math.abs(s.distance-stop.d)<.01));}
}
console.log("PASS: regional destinations, two fast corridors, twelve bypasses, expanded river crossings, coastal terrain and indexed bus stops.");
{
 const g=E.fresh(B),loc=E.locate(g.x,g.y,g.a);
 for(const name of ["A1 · autostrada treningowa","S7 · droga ekspresowa",...E.fastCorridors.map(c=>c.name),...E.bypasses.map(b=>b.name)]){const t=E.gpsRoadTarget(name,loc,B);assert.ok(t&&E.gpsPlan(loc,t,B),name);assert.equal(E.roads[t.road].name,name);}
 for(const c of E.fastCorridors)assert.equal(E.gpsRoadTarget(c.name,loc,AM),null);
 for(const v of E.villages){const s=E.urbanSites[v.site],r=E.roads[E.gpsSiteTarget(s.id,B).road];assert.ok(r.feature.siteDestination&&!r.feature.siteAisle);}
 const bridge=E.bridgeSpans.find(b=>b.kind==="bridge"&&!E.roads[b.road].oneway),r=E.roads[bridge.road],on=E.fresh(B);Object.assign(on,E.lane(r,1,bridge.d));on.a=r.a;on.v=3;on.mode="keyboard";E.step(on,{gas:true},.025,false);assert.ok(!on.done&&!on.off);
 const water=E.riverSegments[0],bad=E.fresh(B);bad.x=(water.a[0]+water.b[0])/2;bad.y=(water.a[1]+water.b[1])/2;bad.v=2;bad.mode="keyboard";assert.ok(E.riverAt(bad.x,bad.y)&&!E.locate(bad.x,bad.y,bad.a));E.step(bad,{gas:true},.025,false);assert.ok(bad.done&&bad.events.some(e=>e.msg.includes("Wjazd do wody")));
 const coast=E.fresh(B);Object.assign(coast,{x:100,y:50000,v:2,a:0,mode:"keyboard"});E.step(coast,{gas:true},.025,false);assert.ok(coast.done);
}
console.log("PASS: named road GPS, vehicle restrictions, normal village lanes, drivable bridges and off-road water barrier.");
// The soft-beam profile fades on all sides and the rendering budget leaves physics untouched.
{
 const alpha=E.headlightAlpha;
 assert.equal(alpha(0,0),0);assert.equal(alpha(1,0),0);assert.equal(alpha(.45,1),0);assert.equal(alpha(.45,-1),0);
 assert.ok(alpha(.15,0)>alpha(.5,0)&&alpha(.5,0)>alpha(.9,0)&&alpha(.9,0)>0);
 assert.ok(alpha(.4,.2)>alpha(.4,-.2));assert.ok(alpha(.4,.2)>alpha(.4,.5));assert.equal(alpha(.4,-.4),0);
 const beam=E.lowBeamGeometry(true);
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const f=Math.cos(a),s=Math.sin(a),at=(d,l)=>E.beamAt(0,0,a,d*f-l*s,d*s+l*f,beam);
  for(const d of [12,20,35,48]){assert.ok(at(d,.6)>at(d,-.6));assert.ok(at(d,.6)>0);assert.equal(at(d,-3.6),0);assert.equal(at(d,5.5),0);}
  assert.equal(at(-2,0),0);assert.equal(at(60,0),0);
 }
 for(let i=1;i<99;i++)assert.ok(Math.abs(alpha(i/100,0)-alpha((i+1)/100,0))<.16);
 assert.ok(E.renderPixelRatio(1920,1080,2,0)<E.renderPixelRatio(1920,1080,2,1));
 assert.ok(E.renderPixelRatio(1920,1080,2,1)<E.renderPixelRatio(1920,1080,2,2));
 assert.ok(E.renderPixelRatio(390,510,2,1)<=1.25);
 const p=E.fresh(B),a=E.roadsNear(p.x,p.y,30),ids=a.map(r=>r.id).join(",");a.pop();
 assert.equal(E.roadsNear(p.x,p.y,30).map(r=>r.id).join(","),ids,"cached spatial query cannot be mutated by caller");
}
console.log("PASS: asymmetrical dipped-beam falloff and visual pixel budget.");
// Roadside objects are deterministic, local and respect direction/road class.
{
 const rural=E.roads.find(r=>E.guideSpacing(r)===100&&!r.oneway&&r.len>500&&!r.waterCrossings?.length);
 assert.ok(rural);assert.equal(E.roadLit(rural),false);
 const u=rural.len*.5,p=E.lane(rural,1,u,0),a=E.roadsideNear(p.x,p.y,220),b=E.roadsideNear(p.x+1,p.y,220);
 const posts=a.posts.filter(o=>o.road===rural.id&&o.side===1).sort((a,b)=>a.u-b.u);
 assert.ok(posts.length>=3);assert.ok(posts.every(o=>o.spacing===100&&Math.abs(Math.abs(E.projection(rural,o.x,o.y).side)-rural.width/2-1)<.001));
 for(let i=1;i<posts.length;i++)assert.ok(Math.abs(posts[i].meters-posts[i-1].meters-100)<.001);
 assert.ok(posts.slice(1,-1).every(o=>b.posts.some(q=>q.id===o.id&&q.x===o.x&&q.y===o.y)));
 assert.ok(!a.lamps.some(o=>o.road===rural.id));
 const post=posts[1],before=E.lane(rural,1,post.u-20,0),after=E.lane(rural,1,post.u+20,0);
 assert.equal(E.guideReflectorColor(post,before.x,before.y,rural.a),"red");assert.equal(E.guideReflectorColor(post,after.x,after.y,rural.a+Math.PI),"white");
 const other=a.posts.find(o=>o.road===rural.id&&o.side===-1&&o.u===post.u);assert.ok(other);assert.equal(E.guideReflectorColor(other,before.x,before.y,rural.a),"white");assert.equal(E.guideReflectorColor(other,after.x,after.y,rural.a+Math.PI),"red");
 const beam=E.lowBeamGeometry(true),driver=E.lane(rural,1,post.u-25);assert.ok(E.reflectorLight(driver.x,driver.y,rural.a,post,beam)>0);assert.equal(E.reflectorLight(driver.x,driver.y,rural.a+Math.PI,post,beam),0);
 const lit=E.roads.find(r=>E.roadLit(r)&&r.len>100),dark=E.roads.find(r=>r.urban&&!r.feature.parking&&!r.feature.closed&&!E.roadLit(r)&&r.len>70);
 assert.ok(lit&&dark);const q=E.lane(lit,1,lit.len*.5,0),lamp=E.roadsideNear(q.x,q.y,180).lamps.find(o=>o.road===lit.id);assert.ok(lamp&&lamp.height===7);
 assert.ok(!E.roadsideNear(dark.A.x,dark.A.y,180).lamps.some(o=>o.road===dark.id));
 const bend=E.roads.find(r=>E.guideSpacing(r)===50);assert.ok(bend);
}
console.log("PASS: fixed streetlights, deliberately dark streets, local U-1-style posts, 100 m spacing and direction-dependent reflectors.");
{
 let linked=0;
 for(const r of E.roads){if(!r.chain?.ref)continue;for(const n of [r.A,r.B])for(const b of n.edges){if(b.id<=r.id||b.chain?.key!==r.chain.key||r.oneway||b.oneway)continue;const a=E.roadChainage(r,n===r.A?0:r.len),z=E.roadChainage(b,n===b.A?0:b.len);assert.ok(Math.abs(a.meters-z.meters)<.002||r.feature.bypass&&Math.min(a.meters,z.meters)<.002);linked++;}}
 assert.ok(linked>100);
 const r=E.roads.find(r=>r.chain?.ref&&E.guideSpacing(r)===100&&r.len>1500&&!r.oneway&&!r.waterCrossings?.length),u=(1000-r.chain.start%1000+1000)%1000+1000,p=E.lane(r,1,Math.min(r.len-250,u),0),posts=E.roadsideNear(p.x,p.y,240).posts.filter(o=>o.road===r.id);
 assert.ok(posts.length>=4);
 for(const o of posts){assert.ok(Math.abs(o.meters%100)<.00001);assert.equal(o.km,Math.floor(o.meters/1000));assert.equal(o.hm,Math.floor(o.meters%1000/100));assert.equal(o.ref,o.hm===0?r.chain.ref:null);}
 for(const c of E.fastCorridors){const [a,b]=E.roads.filter(r=>r.feature.fastLink===c.id&&!r.ramp);assert.ok(Math.abs(a.chain.start-b.chain.end)<.002&&Math.abs(a.chain.end-b.chain.start)<.002);}
 for(const code of ["E-2a","E-19a","E-5"]){const signs=E.signs.filter(s=>s.code===code);assert.ok(new Set(signs.map(s=>s.r.id)).size>=10,code);for(const s of signs){const n=E.direct(s.r,s.dir).to;for(const row of Array.isArray(s.value)?s.value:[s.value]){const b=E.roads[row.road];assert.equal(E.direct(b,row.dir).from,n);assert.ok(!b.oneway||row.dir===1);if(row.targetNode!==undefined){const seen=new Set([n.id]),queue=[E.direct(b,row.dir).to];for(let i=0;i<queue.length&&!seen.has(row.targetNode);i++){const q=queue[i];if(seen.has(q.id))continue;seen.add(q.id);for(const e of q.edges)if(!e.feature.closed&&!e.station&&!e.feature.parking&&(!e.oneway||e.A===q)){const dest=e.A===q?e.B:e.A;if(!seen.has(dest.id))queue.push(dest);}}assert.ok(seen.has(row.targetNode),"signed destination reachable through indicated road");}}}}
 assert.ok(E.signs.filter(s=>s.code==="E-17a").every(s=>[...E.towns,...E.villages].some(t=>t.name===s.value)));
}
console.log("PASS: continuous numbered road chainage, exact hectometres, paired carriageways and graph-connected direction signs.");
// Deterministic local-time weather and actual traction-limited stopping distance.
{
 const date=(day,h,m=0)=>new Date(2026,11,day,h,m);
 for(const h of [7,17])for(const m of [0,15,45,59]){const w=E.weatherAt(date(6,h,m));assert.equal(w.kind,"rain");assert.ok(w.rain>0&&w.rain<=.32&&w.wet===1);assert.equal(w.grip,.72);}
 assert.equal(E.weatherAt(date(6,8,10)).kind,"wet");assert.ok(E.weatherAt(date(6,8,20)).grip<1);
 assert.equal(E.weatherAt(date(6,9)).grip,1);assert.equal(E.weatherAt(date(6,13)).rain,0);assert.equal(E.weatherAt(date(6,19)).grip,1);
 assert.equal(E.weatherAt(date(7,7)).rain,0);assert.ok(E.weatherAt(date(2,7)).mist>0);
 assert.ok(E.weatherAt(date(1,0)).cloud!==E.weatherAt(date(3,14)).cloud);
 function stop(wet,hand,dir=1,mode="keyboard"){
  const g=E.fresh(B);Object.assign(g,{...testStart,v:dir===1?50/3.6:-3.5,mode,weather:E.weatherAt(date(wet?6:7,7))});
  let steps=0;while(Math.abs(g.v)>1e-8&&steps++<2000)E.step(g,hand?{handbrake:true,gas:dir===1,reverse:dir<0}:{},.025,false);
  assert.ok(g.v===0&&g.braking&&!g.done);return g.dist;
 }
 for(const hand of [false,true])for(const dir of [1,-1]){
  const dry=stop(false,hand,dir),wet=stop(true,hand,dir);assert.ok(wet>dry*1.32&&wet<dry*1.52,"wet braking distance must grow");
  assert.ok(Math.abs(dry-stop(false,hand,dir,"touch"))<1e-8);
 }
 assert.ok(E.followingCap(20,{gap:45,v:5},false,false,.72)<E.followingCap(20,{gap:45,v:5},false,false,1));
}
console.log("PASS: Sunday weather windows, drying, light mist, actual longer stopping distance, keyboard/mobile release brake and wet following.");
// The new signs describe an existing road, service or junction.
{
 const coverage=E.signCoverage();assert.equal(E.addedSignCodes.length,14);
 for(const code of E.addedSignCodes){
  assert.ok(coverage[code]?.sites>=10,code+" requires actual distinct sites");
  for(const s of E.signs.filter(s=>s.code===code)){
   const q=E.direct(s.r,s.dir);
   if(["A-1","A-2","A-3","A-4"].includes(code)){
    const bend=E.bendContinuation(q);assert.ok(bend&&bend.r.id===s.value.bend);
    const a=E.ang(bend.a-q.a);assert.ok(Math.abs(a)>.4&&Math.abs(a)<2.4);assert.equal(a>0,code==="A-1"||code==="A-3");
    if(code==="A-3"||code==="A-4"){const n=E.bendContinuation(bend);assert.ok(n&&n.r.id===s.value.next&&Math.abs(E.ang(n.a-bend.a))>.4);}
    const d=s.r.len-s.distance,limit=E.R.speedLimit(s.r.tag,E.vehicle(B));assert.ok(limit>60?d>=150&&d<=300:d<=100);
   }else if(code==="A-16"){
    const c=E.crossings[s.value.crossing];assert.equal(c.r,s.r);assert.ok(c.school||c.r.feature.school);assert.ok((s.dir===1?c.d:c.r.len-c.d)>s.distance);
   }else if(code==="A-29"){assert.equal(q.to.id,s.value.node);assert.equal(E.rule(s.r,s.dir),"light");}
   else if(code.startsWith("D-")){const p=E.urbanSites[s.value.site];assert.ok(p&&p.buildings.some(b=>b.services?.includes(code)));assert.equal(s.r.feature.siteId,p.id);assert.ok(s.r.feature.siteAisle);}
   else{assert.equal(s.value,s.r.chain.ref);assert.equal(s.r.chain.kind,code==="E-15c"?"motorway":code==="E-15d"?"expressway":"national");}
  }
 }
 const origin=E.fresh(B),loc=E.locate(origin.x,origin.y,origin.a);
 for(const p of E.urbanSites.filter(s=>s.buildings.some(b=>b.services))){assert.ok(E.gpsPlan(loc,E.gpsSiteTarget(p.id,B),B));assert.ok(p.buildings.every(b=>b.x>=p.x&&b.y>=p.y&&b.x+b.w<=p.x+p.w&&b.y+b.h<=p.y+p.h));}
 assert.ok(html.includes('code==="A-29"')&&html.includes('code==="D-25"')&&html.includes('code==="D-29"'));
}
console.log("PASS: 14 additional warning/service/route sign families, linked curves, signal nodes, crossings, reachable services and numbered roads.");
const wrong=E.fresh(B);wrong.x=13997.75;wrong.v=4;for(let i=0;i<40;i++)E.step(wrong,{gas:true},.025,false);assert.ok(wrong.events.some(e=>e.msg.includes("lewym pasem")));
const traffic=E.fresh(B);for(let i=0;i<120;i++)E.step(traffic,{},.025,true);assert.ok(traffic.traffic.length>0);assert.ok(traffic.traffic.some(n=>n.v>0));
const st=E.stations[0],f=E.fresh(B);f.x=st.x;f.y=st.y;f.a=-Math.PI/2;f.fuel=10;assert.ok(E.atStation(f));assert.ok(E.refuel(f));assert.equal(f.fuel,50);assert.equal(f.gameLost,10);assert.ok(!E.refuel(f));
const reserve=E.fresh(B,true);assert.equal(F.range(reserve),60);F.advance(reserve,59000);assert.equal(F.range(reserve),1);F.advance(reserve,1000);assert.equal(F.outcome(reserve),"tow");
// Fixed-step simulation uses metres, seconds and m/s, with no accelerated distance.
const real=E.fresh(B);Object.assign(real,testStart);real.mode="keyboard";
for(let i=0;i<2400;i++){real.v=50/3.6+3.5*.025;E.step(real,{},.025,false);}
assert.ok(Math.abs(real.dist-833.3333333333)<.001);
assert.ok(Math.abs(real.t-60)<.001);
const fast=E.fresh(B);Object.assign(fast,testStart);fast.mode="keyboard";
for(let i=0;i<2400;i++){fast.v=90/3.6+3.5*.025;E.step(fast,{},.025,false);}
assert.ok(Math.abs(fast.dist-1500)<.001);
const reward=E.fresh(B);F.advance(reward,10000);assert.equal(reward.earned,50);F.advance(reward,40000);assert.equal(reward.earned,350);F.advance(reward,50000);assert.equal(reward.earned,1200);
const overspeed=E.fresh(B);for(let i=0;i<30;i++)E.R.assess(overspeed,76,50,.025);assert.equal(overspeed.score,85);assert.ok(overspeed.events[0].msg.includes("26 km/h"));
assert.ok(!html.includes('id="spawn"')&&html.includes('id="clock"')&&html.includes("100dvh")&&html.includes('id="fuel"')&&html.includes('id="speed"')&&html.includes('id="points"'));
assert.ok(html.includes('g.bank+=200')&&html.includes('if(!shared)')&&html.includes('snapshot:checkpoint'));
assert.ok(!/overpass|openstreetmap|driving-map-packs|api\/driving-map/i.test(html));


// Rush-hour demand follows local device time, not the player's distance or speed.
{
 const local=(hour,min=0,day=1)=>new Date(2026,11,day,hour,min);
 const epoch=(hour,min=0,day=1)=>local(hour,min,day).getTime()/1000;
 assert.equal(E.rushDemand(local(7,30)),1);assert.equal(E.rushDemand(local(15,30)),1);
 assert.equal(E.rushDemand(local(12,30)),0);assert.equal(E.rushDemand(local(0,30)),0);
 assert.equal(E.rushDemand(local(6,45)),0);assert.equal(E.rushDemand(local(8,15)),0);
 assert.ok(E.rushDemand(local(6,55))>0&&E.rushDemand(local(6,55))<1);
 assert.ok(E.rushDemand(local(16,5))>0&&E.rushDemand(local(16,5))<1);
 assert.equal(E.rushDemand(local(7,30,5)),.35);
 assert.equal(E.trafficCapacity(epoch(7,30),{urban:true}),28);
 assert.equal(E.trafficCapacity(epoch(15,30),{urban:false,feature:{bypass:true}}),22);
 assert.equal(E.trafficCapacity(epoch(7,30),{motorway:true}),18);
 assert.equal(E.trafficCapacity(epoch(7,30),{}),12);
 assert.equal(E.trafficCapacity(epoch(12,30),{urban:true}),12);
 assert.equal(E.trafficCapacity(100.5,{urban:true}),12);
 function sample(hour){
  const q=E.fresh(B);q.worldT=epoch(hour,30);
  let max=0,stopped=0;
  for(let i=0;i<600;i++){
   E.advanceWorld(q,.05);
   const cars=q.traffic.filter(n=>n.kind!=="bus");
   max=Math.max(max,cars.length);stopped=Math.max(stopped,cars.filter(n=>n.v<.5).length);
  }
  assert.equal(q.dist,0);assert.equal(q.fuel,50);assert.equal(q.t,0);
  return {q,max,stopped};
 }
 const normal=sample(12),morning=sample(7),afternoon=sample(15);
 assert.equal(normal.max,12);assert.ok(morning.max>normal.max&&morning.max<=28);
 assert.ok(afternoon.max>normal.max&&afternoon.max<=28);
 assert.ok(morning.stopped>=2&&afternoon.stopped>=2);
 const active=morning.q,previous=new Set(active.traffic.filter(n=>n.kind!=="bus"&&Math.hypot(E.npcPoint(n).x-active.x,E.npcPoint(n).y-active.y)<200).map(n=>n.id));
 active.worldT=epoch(9,0);E.advanceWorld(active,.05);
 assert.ok([...previous].every(id=>active.traffic.some(n=>n.id===id)),"Existing cars must not disappear when peak demand ends");
 console.log("PASS: local weekday rush windows, gradual shoulders, weekend/rural demand, autonomous congestion and no forced deletion at peak end.");
}



{
 const q=E.fresh(B),safe={x:q.x,y:q.y,a:q.a};
 assert.ok(E.startAccident(q,safe,()=>0));assert.equal(q.accident.phase,"quiz");assert.equal(q.v,0);assert.ok(E.accidentQuestion(q)&&E.hazardLights(q));
 E.tickAccident(q,2);assert.ok(E.accidentVehicles(q).length>0);
 E.tickAccident(q,2);assert.equal(q.accident.phase,"quiz");
 const prior=q.accident.ids.slice();const before=q.dist;E.step(q,{gas:true},.025,false);assert.equal(q.dist,before);
 for(let i=0;i<3;i++){assert.equal(E.accidentQuestion(q).number,i+1);assert.ok(E.answerAccident(q,q.accident.orders[i].indexOf(0)));assert.ok(E.accidentQuestion(q).result.ok);assert.equal(E.accidentQuestion(q).number,i+1);assert.ok(E.nextAccidentQuestion(q));}
 assert.equal(q.accident.phase,"departure");q.traffic=[];E.tickAccident(q,5);assert.ok(!q.accident&&!q.done&&!E.hazardLights(q));
 assert.ok(E.startAccident(q,{x:q.x,y:q.y,a:q.a},()=>0));assert.ok(q.accident.ids.every(i=>!prior.includes(i)));
 E.tickAccident(q,4);const bank=q.bank;assert.equal(E.answerAccident(q,q.accident.orders[0].indexOf(1)),false);assert.equal(q.bank,bank-1);assert.ok(!q.done&&!E.accidentQuestion(q).result.ok);assert.equal(E.nextAccidentQuestion(q),true);assert.ok(!q.done&&q.accident.index===1&&E.hazardLights(q));assert.ok(html.includes('[data-key="left"]{grid-column:4;grid-row:1}')&&html.includes('[data-key="right"]{grid-column:5;grid-row:1}'));q.worldT=0;assert.ok(E.blink(q));q.worldT=.5;assert.ok(!E.blink(q));
 assert.ok(html.includes('id="accident"')&&html.includes("E.answerAccident(g,i)")&&html.includes("E.accidentVehicles(g)")&&html.includes('id="aid-next"'));
}


{
 const expected=[[1,50,1],[10,50,1],[11,100,2],[15,100,2],[16,200,3],[21,300,5],[26,400,7],[31,800,9],[41,1000,11],[51,1500,13],[61,2000,14],[71,2500,15]];
 assert.equal(E.speedTicket(0),null);assert.equal(E.speedTicket(-1),null);
 for(const [v,pln,points] of expected){const q=E.speedTicket(v);assert.equal(q.pln,pln);assert.equal(q.points,points);}
 assert.ok(E.enforcementSites.filter(s=>s.kind==="radar").length>=10);assert.ok(E.enforcementSites.filter(s=>s.kind==="laser").length>=10);
 for(const kind of ["radar","laser"]){const s=E.enforcementSites.find(s=>s.kind===kind),r=E.roads[s.road],g=E.fresh(B);g.v=20;g.worldT=0;while(!E.enforcementActive(s,g.worldT))g.worldT+=300;
 const l=d=>({r,dir:s.dir,u:s.dir===1?d:r.len-d});const before=l(s.d-.5),after=l(s.d+.5);
 assert.equal(E.enforceSpeed(g,before,after,50,50),null);assert.equal(E.enforceSpeed(g,l(s.d-2),before,76,50),null);assert.equal(g.legalPoints||0,0);
 const ticket=E.enforceSpeed(g,before,after,76,50);assert.equal(ticket.pln,400);assert.equal(g.legalPoints,7);assert.equal(g.finesPLN,400);assert.equal(g.score,100);assert.equal(g.gameLost,0);
 assert.equal(E.enforceSpeed(g,after,l(s.d+2),76,50),null);assert.equal(g.tickets.length,1);
 if(kind==="laser"){assert.equal(g.policeStop.phase,"requested");E.tickPolice(g,1);assert.equal(g.policeStop.phase,"requested");g.v=0;E.tickPolice(g,.05);assert.ok(E.policeHold(g));assert.equal(E.releasePolice(g),false);E.tickPolice(g,3);assert.ok(E.releasePolice(g));assert.equal(g.policeStop,null);assert.equal(g.tickets.length,1);}else assert.ok(!g.policeStop);
 }
 const g=E.fresh(B);for(let i=0;i<30;i++)E.R.assess(g,76,50,.025);assert.equal(g.legalPoints||0,0);assert.equal(g.finesPLN||0,0);
 assert.ok(html.includes('id="legal-points"')&&html.includes('id="fines-pln"')&&html.includes("E.enforcementNear(g)"));assert.ok(html.includes('id="police-release"')&&html.includes('s.kind==="radar"'));
}

// Autonomous crash: newly intersecting oriented bodies stay as a local obstacle.
{
 const a={x:0,y:0,a:0,length:4.5,width:1.85},b={...a,x:4.7};
 assert.ok(!E.npcContact(a,b));assert.ok(E.npcContact(a,{...b,x:4.3}));
 assert.ok(!E.npcContact(a,{...a,y:2.4}));assert.ok(E.npcContact(a,{...a,a:Math.PI/2,x:2.8}));
 assert.ok(!E.npcContact(a,{...a,a:Math.PI/2,x:4.0}));
 const r=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&E.passZone(r,1,150));
 const q=E.fresh(B);Object.assign(q,E.lane(r,1,90));q.a=r.a;q.worldT=.01;
 const lead={id:"crash-lead",kind:"car",road:r.id,dir:1,d:150,v:0,wait:0};
 const rear={id:"crash-rear",kind:"car",road:r.id,dir:1,d:145.1,v:20,wait:0};
 q.traffic=[lead,rear];const score=q.score;
 E.advanceWorld(q,.05);
 assert.ok(lead.crashed&&rear.crashed,"new rear-end contact immobilises both NPCs");
 assert.equal(lead.v,0);assert.equal(rear.v,0);assert.ok(lead.braking&&rear.braking);
 const p=E.npcPoint(rear),gap=E.npcCrashAhead(q);assert.ok(gap>40&&gap<60);
 assert.equal(q.score,score);assert.equal(q.events.length,0);assert.equal(q.fuel,50);assert.equal(q.dist,0);
 for(let i=0;i<10;i++)E.advanceWorld(q,.05);
 assert.equal(rear.v,0);assert.equal(E.npcPoint(rear).x,p.x);assert.equal(E.npcPoint(rear).y,p.y);
 const oldAngle=q.a;q.a=oldAngle+Math.PI;assert.equal(E.npcCrashAhead(q),null);q.a=oldAngle;
 const adjacent=E.fresh(B);Object.assign(adjacent,E.lane(r,1,90));adjacent.a=r.a;adjacent.worldT=.01;
 const n1={id:"adj-a",kind:"car",road:r.id,dir:1,d:150,v:8,wait:0},n2={id:"adj-b",kind:"car",road:r.id,dir:-1,d:r.len-150,v:8,wait:0};
 adjacent.traffic=[n1,n2];E.advanceWorld(adjacent,.05);assert.ok(!n1.crashed&&!n2.crashed);
 assert.ok(html.includes("E.npcCrashAhead(g)")&&html.includes("actor?.crashed"));
 console.log("PASS: oriented NPC contact, rear-end immobilisation, persistent obstruction, no player penalty, adjacent lanes and hazard rendering hooks.");
}

// Autonomous local traffic and fixed public transport services.
const life=E.fresh(B);for(let i=0;i<200;i++)E.advanceWorld(life,.05);
assert.ok(Math.abs(life.worldT-10)<1e-8);assert.equal(life.dist,0);assert.equal(life.fuel,50);
assert.ok(life.traffic.some(n=>n.kind==="cycle")&&life.traffic.some(n=>n.kind==="pirate"));
assert.ok(life.traffic.some(n=>n.kind==="bus"));
assert.ok(E.walkersNear(life).length>0);
assert.equal(E.busRoutes.length,72);assert.equal(E.busStops.length,864);assert.equal(E.tramLines.length,12);assert.equal(E.tramCrossings.length,84);
for(const route of E.busRoutes)assert.ok(route.legs.every((l,i)=>E.direct(E.roads[l.road],l.dir).to===E.direct(E.roads[route.legs[(i+1)%route.legs.length].road],route.legs[(i+1)%route.legs.length].dir).from));
for(const line of E.tramLines){const a=E.tramAt(line,0),b=E.tramAt(line,45);assert.ok(a&&b);assert.ok(Math.abs(a.y-b.y)>1||a.dir!==b.dir);assert.ok(line.legs.every(l=>l.dwell>=10&&l.run>0));}
const bus=E.busAt(E.busRoutes[0],90);assert.equal(bus.kind,"bus");assert.ok(E.roads[bus.road]);
const passRoad=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&E.passZone(r,1,150));
assert.ok(passRoad);
function passGame(withOncoming=false){const q=E.fresh(B),p=E.lane(passRoad,1,150,-2.25);q.x=p.x;q.y=p.y;q.a=E.direct(passRoad,1).a;q.v=15;q.signal=-1;
 q.traffic=[{id:"slow",kind:"cycle",road:passRoad.id,dir:1,d:170,v:4,wait:0,color:"#789"}];if(withOncoming)q.traffic.push({id:"oncoming",kind:"car",road:passRoad.id,dir:-1,d:passRoad.len-180,v:15,wait:0,color:"#789"});return q;}
const allowed=passGame();for(let i=0;i<20;i++)E.playerPass(allowed,E.locate(allowed.x,allowed.y,allowed.a),.05);assert.ok(allowed.pass);assert.equal(allowed.score,100);
const unsafe=passGame(true);for(let i=0;i<20;i++)E.playerPass(unsafe,E.locate(unsafe.x,unsafe.y,unsafe.a),.05);assert.ok(!unsafe.pass);assert.ok(unsafe.score<100);
const closeCycle=passGame();const cp=E.lane(passRoad,1,170,2.7);closeCycle.x=cp.x;closeCycle.y=cp.y;E.playerPass(closeCycle,E.locate(closeCycle.x,closeCycle.y,closeCycle.a),.05);assert.ok(closeCycle.events.some(e=>e.msg.includes("1 m")));
console.log("PASS: autonomous clock, pedestrians, cyclists, speeding drivers, public transport route connectivity and safe/unsafe overtaking.");


// Intersection priority: right-hand rule, signed road and blocked exits.
const equalNode=E.nodes.find(n=>n.type==="equal"&&n.edges.filter(r=>!r.oneway&&r.len>45).length===4&&n.edges.every(r=>!r.feature.closed&&!r.feature.parking&&Math.min(Math.abs(r.dx),Math.abs(r.dy))<.001));
assert.ok(equalNode);
function incoming(n,r){return E.direct(r,r.B===n?1:-1);}
const inRoad=equalNode.edges.map(r=>incoming(equalNode,r)).find(q=>Math.abs(q.a)<.01);
assert.ok(inRoad);
const otherRight=equalNode.edges.map(r=>incoming(equalNode,r)).find(q=>Math.abs(q.a+Math.PI/2)<.01);
const otherLeft=equalNode.edges.map(r=>incoming(equalNode,r)).find(q=>Math.abs(q.a-Math.PI/2)<.01);
function actor(q,d,v,id="other"){return {...E.lane(q.r,q.dir,d),id,road:q.r.id,dir:q.dir,v,kind:"car"};}
const meD=inRoad.r.len-7;
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[actor(otherRight,otherRight.r.len-12,5)],"player"),"right");
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[actor(otherLeft,otherLeft.r.len-12,5)],"player"),null);
const exit=E.straightExit(inRoad.r,inRoad.dir);assert.ok(exit);
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[actor(exit,7,0)],"player"),"queue");
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[actor(exit,30,0)],"player"),null);
const signed=E.nodes.find(n=>n.type==="yield"&&n.edges.filter(r=>!r.oneway&&r.len>45).length===4&&n.edges.every(r=>!r.feature.closed&&!r.feature.parking&&Math.min(Math.abs(r.dx),Math.abs(r.dy))<.001));
assert.ok(signed);
const main=signed.edges.map(r=>incoming(signed,r)).find(q=>E.rule(q.r,q.dir)===null);
const minor=signed.edges.map(r=>incoming(signed,r)).find(q=>E.rule(q.r,q.dir)==="yield");
assert.ok(main&&minor);
assert.equal(E.junctionReason(minor.r,minor.dir,minor.r.len-7,3,[actor(main,main.r.len-12,5)],"player"),"priority");
assert.equal(E.junctionReason(main.r,main.dir,main.r.len-7,3,[actor(minor,minor.r.len-12,5)],"player"),null);
// Actual NPC physics: queue at the exit keeps a compliant approaching car from entering.
const queued=E.fresh(B);Object.assign(queued,E.lane(exit.r,exit.dir,7));queued.a=exit.a;queued.v=0;
queued.traffic=[{id:"queue-probe",kind:"car",road:inRoad.r.id,dir:inRoad.dir,d:inRoad.r.len-16,v:5,wait:0,color:"#789",nextRoad:exit.r.id}];
for(let i=0;i<160;i++)E.advanceWorld(queued,.05);
const waiting=queued.traffic.find(n=>n.id==="queue-probe");assert.ok(waiting&&waiting.road===inRoad.r.id&&waiting.d<=inRoad.r.len-4.5&&waiting.v<.5);
console.log("PASS: right-hand priority, signed priority, blocked junction exit and actual NPC queue braking.");
// Signal detection must not mistake a bend or a transient projection onto an intersecting road for a turn.
{
 let bendCount=0,turnCount=0,straightCount=0;
 for(const r of E.roads){
  if(r.len<15||r.station||r.feature.roundabout)continue;
  const from=E.direct(r,1);
  for(const b of from.to.edges){if(b===r||b.len<15||b.station||b.feature.roundabout)continue;
   const dir=b.A===from.to?1:-1;if(!E.gpsAllowed(b,dir,B))continue;
   const q=E.direct(b,dir),delta=E.ang(q.a-from.a),kind=E.junctionManeuver(from,q);
   const old={r,dir:1,u:r.len-2},near={r:b,dir,u:dir===1?1:b.len-1},far={r:b,dir,u:dir===1?9:b.len-9};
   const g=E.fresh(B);g.v=5;g.a=from.a;g.signal=0;
   if(from.to.edges.length===2&&Math.abs(delta)>.65&&Math.abs(delta)<2.7){assert.equal(kind,"straight");assert.equal(E.playerJunctionManeuver(g,old,near),null);g.a=q.a;assert.equal(E.playerJunctionManeuver(g,near,far),null);bendCount++;}
   if(Math.abs(delta)<.30&&from.to.edges.length>=3){assert.equal(kind,"straight");assert.equal(E.playerJunctionManeuver(g,old,near),null);assert.equal(E.playerJunctionManeuver(g,near,far),null);straightCount++;}
   if(["left","right"].includes(kind)&&Math.abs(delta)>.75&&Math.abs(delta)<2.3){
    assert.equal(E.playerJunctionManeuver(g,old,near),null);assert.equal(E.playerJunctionManeuver(g,near,far),null,"straight heading must not trigger signal fault");g.a=q.a;const result=E.playerJunctionManeuver(g,near,far);assert.ok(result&&result.required===Math.sign(delta)&&result.signal===0,JSON.stringify({r:r.id,b:b.id,node:from.to.id,fromLen:r.len,toLen:b.len,turn:g.pendingTurn,approach:g.turnApproach,result}));assert.equal(E.playerJunctionManeuver(g,far,far),null);turnCount++;
   }
  }
  if(bendCount>=3&&turnCount>=3&&straightCount>=3)break;
 }
 assert.ok(bendCount>0&&turnCount>0&&straightCount>0);
}
console.log("PASS: connected road bends, actual straight crossing, transient side projection and confirmed real turn.");
// Exit storage is based on bumper clearance and lane occupancy, with the actual vehicle length.
{
 const q=exit,base=(d,v,offset=q.r.width*.25,extra={})=>({...actor(q,d,v),...E.lane(q.r,q.dir,d,offset),...extra});
 const check=(actors,length=4.6,width=1.85,eta=.4)=>E.exitQueueBlocked(q,actors,"player",length,width,eta);
 const narrowGap=base(13,0);
 assert.equal(check([narrowGap]),false,"car fits behind queue");
 assert.equal(check([narrowGap],8,2.55),true,"long vehicle must wait");
 assert.equal(check([base(10,2.6)]),true,"crawling queue is not a free exit");
 assert.equal(check([base(10,2.6)],4.6,1.85,1.5),true,"do not extrapolate a creeping queue");
 assert.equal(check([base(10,8)],4.6,1.85,1),false,"departing vehicle clears the required space");
 assert.equal(check([base(10,8)],4.6,1.85,0),true,"still occupied on immediate entry");
 assert.equal(check([base(7,0,q.r.width/2+1.35,{kind:"bus",width:2.55,length:11.5})]),false,"bus in a separated bay is not in the lane");
 assert.equal(check([base(7,0,q.r.width*.25,{kind:"bus",width:2.55,length:11.5})]),true,"bus stopped in lane blocks exit");
 assert.equal(check([base(7,0,-q.r.width*.25)]),false,"adjacent lane does not block exit");
 assert.equal(check([base(7,0,q.r.width*.25,{id:"player"})]),false,"ignore self");
 assert.equal(check([base(7,0,q.r.width*.25,{dir:-q.dir})]),false,"opposite direction alone does not make an exit queue");
 assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[narrowGap],"player",q,8,0,2.55),"queue");
 assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[narrowGap],"player",q,4.6,0,1.85),null);
 // A slow queue clearing during a continuous run releases a waiting NPC.
 const sim=E.fresh(B);Object.assign(sim,E.lane(q.r,q.dir,9));sim.a=q.a;sim.v=0;sim.worldT=100.1;
 sim.traffic=[{id:"storage-probe",kind:"car",road:inRoad.r.id,dir:inRoad.dir,d:inRoad.r.len-14,v:4,wait:0,nextRoad:q.r.id}];
 for(let i=0;i<120;i++)E.advanceWorld(sim,.05);
 const n=sim.traffic.find(a=>a.id==="storage-probe");assert.ok(n&&n.road===inRoad.r.id&&n.d<=inRoad.r.len-4.5&&n.v<.6);
 Object.assign(sim,E.lane(q.r,q.dir,55));
 // Remove unrelated spawns for deterministic isolation while retaining the live NPC.
 for(let i=0;i<160&&n.road===inRoad.r.id;i++){sim.traffic=[n];E.advanceWorld(sim,.05);}
 assert.equal(n.road,q.r.id,"waiting car proceeds when exit space opens");
}
console.log("PASS: realistic exit storage, vehicle length, crawling queues, bus bay, adjacent lane and release after a stopped queue clears.");


// Adaptive following: real bumper gap, separate lanes and art. 19 ust. 3a.
const highway=E.roads.find(r=>r.motorway&&r.len>500&&E.straightExit(r,1)?.r.motorway);
assert.ok(highway);
const hp=E.lane(highway,1,150);
function ha(id,d,v,off=highway.width*.25){return {...E.lane(highway,1,d,off),id,road:highway.id,dir:1,v,kind:"car"};}
assert.ok(Math.abs(E.legalGap(100/3.6)-50)<1e-9);
assert.ok(Math.abs(E.legalGap(120/3.6)-60)<1e-9);
const lead=E.followingLeader(highway,1,hp,[ha("left",160,8,-2),ha("front",190,8)],"player",4.6);
assert.equal(lead.id,"front");assert.ok(Math.abs(lead.gap-35.45)<1e-8);
assert.equal(E.followingLeader(highway,1,hp,[ha("left",160,8,-2)],"player",4.6),null);
const exitH=E.straightExit(highway,1);
const across=E.followingLeader(highway,1,E.lane(highway,1,highway.len-20),[{...E.lane(exitH.r,exitH.dir,20),id:"next",road:exitH.r.id,dir:exitH.dir,v:12,kind:"car"}],"player",4.6);
assert.ok(across&&across.id==="next"&&Math.abs(across.gap-35.45)<.03);
assert.ok(E.followingCap(27.78,{gap:20,v:0},true)<12);
assert.ok(E.followingCap(27.78,{gap:65,v:27.78},true)>27.78);
assert.equal(E.followingCap(0,{gap:2,v:0}),0);
const headway=E.fresh(B);Object.assign(headway,hp);headway.a=highway.a;headway.v=100/3.6;
const close=[ha("front",190,22)];
const hloc=E.locate(headway.x,headway.y,headway.a);
for(let i=0;i<39;i++)E.playerFollowing(headway,hloc,.05,close);
assert.equal(headway.score,100);assert.ok(headway.followWarning.includes("min. 50"));
for(let i=0;i<100;i++)E.playerFollowing(headway,hloc,.05,close);
assert.equal(headway.score,85);assert.equal(headway.events.filter(x=>x.msg.includes("art. 19")).length,1);
E.playerFollowing(headway,hloc,.05,[ha("front",220,22)]);assert.equal(headway.follow,null);assert.equal(headway.followWarning,"");
const cut=E.fresh(B);Object.assign(cut,hp);cut.a=highway.a;cut.v=100/3.6;
for(let i=0;i<20;i++)E.playerFollowing(cut,hloc,.05,close);
E.playerFollowing(cut,hloc,.05,[ha("cut-in",185,15)]);
assert.equal(cut.score,100);assert.ok(cut.follow.time<.1);
const passing=E.fresh(B);Object.assign(passing,E.lane(highway,1,150,-2));passing.a=highway.a;passing.v=100/3.6;passing.pass={road:highway.id,id:"slow",age:1};
E.playerFollowing(passing,E.locate(passing.x,passing.y,passing.a),3,[ha("left",180,20,-2)]);
assert.equal(passing.score,100);
// Actual NPC brakes before reaching a stationary car; it may subsequently overtake.
const slowed=E.fresh(B);Object.assign(slowed,E.lane(highway,1,240));slowed.a=highway.a;slowed.v=0;
slowed.traffic=[{id:"brake-probe",kind:"car",road:highway.id,dir:1,d:150,v:100/3.6,wait:0,color:"#789"}];
for(let i=0;i<20;i++)E.advanceWorld(slowed,.05);
const brakingCar=slowed.traffic.find(n=>n.id==="brake-probe");
assert.ok(brakingCar&&brakingCar.v<24&&brakingCar.d<177,"NPC must begin slowing behind stationary player");
console.log("PASS: bumper distances, adaptive following, A/S lane isolation and art. 19 training grace period.");
{
 let curved=null,multi=null;
 for(const r of E.roads)for(const dir of r.oneway?[1]:[1,-1]){
  if(r.feature.roundabout||r.ramp||r.station||r.feature.parking||r.len<20||r.motorway||r.expressway)continue;
  const a=E.followingContinuation(r,dir);if(!a||a.r.feature.roundabout||a.r.ramp||a.r.len<20||a.r.motorway||a.r.expressway)continue;
  if(!curved&&Math.abs(E.ang(a.a-E.direct(r,dir).a))>.3)curved={r,dir,a};
  const b=E.followingContinuation(a.r,a.dir);
  if(!multi&&b&&a.r.len<125&&b.r.len>15&&!b.r.ramp&&!b.r.feature.roundabout&&!b.r.motorway&&!b.r.expressway)multi={r,dir,a,b};
 }
 assert.ok(curved&&multi);
 for(const {r,dir,a,b} of [curved,multi]){
  const q=b||a,p=E.lane(r,dir,r.len-10),d=12,o={...E.lane(q.r,q.dir,d),id:"queue",road:q.r.id,dir:q.dir,v:0,kind:"car"},lead=E.followingLeader(r,dir,p,[o],"follower",4.5),centre=10+(b?a.r.len:0)+d;
  assert.ok(lead&&Math.abs(lead.centre-centre)<.0001&&Math.abs(lead.gap-(centre-4.5))<.0001);
  assert.equal(E.followingLeader(r,dir,p,[{...o,dir:-q.dir}],"follower"),null);
  assert.equal(E.followingLeader(r,dir,p,[{...o,...E.lane(q.r,q.dir,d,-q.r.width*.25)}],"follower"),null);
  assert.equal(E.followingLeader(r,dir,p,[o],"follower",4.5,centre-1),null);
 }
 assert.equal(E.followingBrake(20,{v:20,gap:1}),4.8);assert.equal(E.followingBrake(20,{v:0,gap:100}),4.8);
 assert.ok(E.followingBrake(20,{v:0,gap:33})>6);assert.equal(E.followingBrake(30,{v:0,gap:3}),8.5);
 const g=E.fresh(B);Object.assign(g,E.lane(highway,1,240));g.a=highway.a;g.v=0;
 const npc={id:"emergency-brake-probe",kind:"car",road:highway.id,dir:1,d:202,v:20,wait:0,color:"#789"};
 g.traffic=[npc];let minGap=Infinity,braked=false;
 for(let i=0;i<200;i++){
  E.advanceWorld(g,.05);g.traffic=g.traffic.filter(n=>n.id===npc.id);
  // After a successful overtake the player is behind, not an overlapping bumper.
  if(npc.road===highway.id&&Math.abs(npc.lateral-highway.width*.25)<1.5)minGap=Math.min(minGap,Math.abs(240-npc.d)-(4.6+4.5)/2);
  if(i===0)braked=npc.v<19.76;
 }
 assert.ok(braked);assert.ok(minGap>0,"minimum non-overlap gap: "+minGap);
 assert.equal(g.v,0);assert.ok(g.worldT>9.9);
}
console.log("PASS: connected multi-edge following, bend distance, stationary-player emergency braking and no bumper overlap in test scenario.");

// Left turn: a real connected branch, oncoming straight/right priority, opposing left turns,
// and observable braking before the turn. The player indication alone does not charge a penalty.
const leftExit=E.turnExit(inRoad.r,inRoad.dir,-1),rightExit=E.turnExit(inRoad.r,inRoad.dir,1);
assert.ok(leftExit&&rightExit&&E.ang(leftExit.a-inRoad.a)<-.65&&E.ang(rightExit.a-inRoad.a)>.65);
const opposite=equalNode.edges.map(r=>incoming(equalNode,r)).find(q=>Math.abs(E.ang(q.a-inRoad.a))>2.7);
const oppositeActor=actor(opposite,opposite.r.len-13,5,"opposite");
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[oppositeActor],"player",leftExit,4.5,0),"oncoming");
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[oppositeActor],"player",exit,4.5,0),null);
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[oppositeActor],"player",rightExit,4.5,0),null);
const otherLeftExit=E.turnExit(opposite.r,opposite.dir,-1);
const leftOpponent={...oppositeActor,n:{kind:"car",road:opposite.r.id,dir:opposite.dir,nextRoad:otherLeftExit.r.id}};
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[leftOpponent],"player",leftExit,4.5,0),null);
const otherRightExit=E.turnExit(opposite.r,opposite.dir,1);
const rightOpponent={...oppositeActor,n:{kind:"car",road:opposite.r.id,dir:opposite.dir,nextRoad:otherRightExit.r.id}};
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[rightOpponent],"player",leftExit,4.5,0),"oncoming");
const farOpponent=actor(opposite,opposite.r.len-40,2,"far");
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[farOpponent],"player",leftExit,4.5,0),null);
const turnProbe=E.fresh(B);Object.assign(turnProbe,E.lane(opposite.r,opposite.dir,opposite.r.len-15));turnProbe.a=opposite.a;turnProbe.v=5;
turnProbe.traffic=[{id:"turn-probe",kind:"car",road:inRoad.r.id,dir:inRoad.dir,d:inRoad.r.len-16,v:7,wait:0,color:"#789",nextRoad:leftExit.r.id}];
for(let i=0;i<20;i++)E.advanceWorld(turnProbe,.05);
const turning=turnProbe.traffic.find(n=>n.id==="turn-probe");assert.ok(turning&&turning.junctionSignal===-1&&turning.v<7&&turning.road===inRoad.r.id);
assert.ok(html.includes("actor?.junctionSignal"));
console.log("PASS: left-turn branch selection, opposite straight/right priority, opposing left turns and NPC braking/indicators.");


// Smooth lane connectors: continuity at entry/exit, heading, distance, bus route transition,
// and actual NPC integration without a lane-to-lane teleport.
const smoothActor={id:"smooth",kind:"car",road:inRoad.r.id,dir:inRoad.dir,v:4,wait:1};
for(const out of [leftExit,rightExit]){
 const curve=E.turnConnector(inRoad.r,inRoad.dir,out,smoothActor);assert.ok(curve&&curve.length>0);
 const start=E.lane(inRoad.r,inRoad.dir,curve.start),end=E.lane(out.r,out.dir,curve.end);
 const a=E.turnPoint(curve,0),b=E.turnPoint(curve,curve.length);
 assert.ok(Math.hypot(a.x-start.x,a.y-start.y)<1e-8&&Math.hypot(b.x-end.x,b.y-end.y)<1e-8);
 assert.ok(Math.abs(E.ang(a.a-inRoad.a))<1e-8&&Math.abs(E.ang(b.a-out.a))<1e-8);
 let previous=a;
 for(let m=.1;m<curve.length;m+=.1){const pos=E.turnPoint(curve,m);assert.ok(Math.hypot(pos.x-previous.x,pos.y-previous.y)<.13);assert.ok(Math.abs(E.ang(pos.a-previous.a))<.35);previous=pos;}
 const n={...smoothActor,d:curve.start,turn:curve};E.moveTurn(n,curve.length+.4);
 assert.equal(n.road,out.r.id);assert.ok(Math.abs(n.d-curve.end-.4)<1e-8);assert.equal(n.turn,null);
}
const smooth=E.fresh(B);
Object.assign(smooth,E.lane(inRoad.r,inRoad.dir,inRoad.r.len-95));smooth.a=inRoad.a;
smooth.worldT=.01;
const sc=E.turnConnector(inRoad.r,inRoad.dir,rightExit,smoothActor);
const sn={...smoothActor,d:sc.start-.2,nextRoad:rightExit.r.id,color:"#789"};smooth.traffic=[sn];
let previousPoint=E.npcPoint(sn),sawCurve=false,maxJump=0;
for(let i=0;i<100;i++){E.advanceWorld(smooth,.025);const pos=E.npcPoint(sn);maxJump=Math.max(maxJump,Math.hypot(pos.x-previousPoint.x,pos.y-previousPoint.y));previousPoint=pos;if(sn.turn)sawCurve=true;if(sn.road===rightExit.r.id)break;}
assert.ok(sawCurve,"real NPC should enter curve");
assert.equal(sn.road,rightExit.r.id);assert.ok(maxJump<.3,"NPC must not jump between lane centres");
const occupiedCurve=E.turnConnector(inRoad.r,inRoad.dir,rightExit,smoothActor);
assert.equal(E.junctionReason(inRoad.r,inRoad.dir,meD,3,[{...actor(otherRight,otherRight.r.len-30,0),n:{turn:occupiedCurve}}],"player",exit,4.5,0),"occupied");
assert.ok(html.includes("E.npcHeading(n)"));
console.log("PASS: continuous left/right curve, arc-length travel, heading, actual NPC turn and occupied junction.");



// Bus bay path must be position-continuous and aligned to the travelled tangent.
{
 const route=E.busRoutes.find(r=>r.legs.some(l=>l.stop!==undefined&&E.roads[l.road].len>60));
 assert.ok(route);const i=route.legs.findIndex(l=>l.stop!==undefined&&E.roads[l.road].len>60),leg=route.legs[i],r=E.roads[leg.road],stop=E.busStops[leg.stop];
 const n={kind:"bus",route:route.id,routeIndex:i,road:r.id,dir:leg.dir,d:stop.d,v:3,served:false};
 const normal=r.width*.25,bay=r.width/2+1.35;
 const span=E.busBayPose(n,r).span;
 n.d=stop.d-span;assert.ok(Math.abs(E.busBayPose(n,r).lateral-normal)<1e-8);assert.ok(Math.abs(E.ang(E.npcHeading(n)-E.direct(r,n.dir).a))<1e-8);
 let p=E.npcPoint(n),a=E.npcHeading(n);
 for(let j=1;j<=100;j++){n.d=stop.d-span+span*j/100;const q=E.npcPoint(n),b=E.npcHeading(n);assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<.4);assert.ok(Math.abs(E.ang(b-a))<.08);p=q;a=b;}
 assert.ok(Math.abs(E.busBayPose(n,r).lateral-bay)<1e-8);
 n.served=true;assert.ok(Math.hypot(E.npcPoint(n).x-p.x,E.npcPoint(n).y-p.y)<1e-8);
 for(let j=1;j<=100;j++){n.d=stop.d+span*j/100;const q=E.npcPoint(n),b=E.npcHeading(n);assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<.4);assert.ok(Math.abs(E.ang(b-a))<.08);p=q;a=b;}
 assert.ok(Math.abs(E.busBayPose(n,r).lateral-normal)<1e-8);
 const c=E.turnConnector(inRoad.r,inRoad.dir,rightExit,{...smoothActor,kind:"bus"});assert.ok(c&&c.length>0);
 assert.ok(html.includes('E.vehicleSilhouette(len,width,tall)')&&html.includes('height*.82'));
}

// A fully stopped four-way equal-junction group must not restart together.
// Courtesy is only an NPC coordination fallback, never a player penalty.
const jam=E.fresh(B);Object.assign(jam,E.lane(inRoad.r,inRoad.dir,inRoad.r.len-95));jam.a=inRoad.a;
const incomingAll=equalNode.edges.map(r=>incoming(equalNode,r));
function stalled(q,i){const out=E.straightExit(q.r,q.dir);return {id:"jam-"+i,kind:"car",road:q.r.id,dir:q.dir,d:q.r.len-6,v:0,wait:1,color:"#789",nextRoad:out.r.id};}
function snapshot(n){return {...E.npcPoint(n),n,id:n.id,road:n.road,dir:n.dir,v:n.v,kind:n.kind,length:4.5};}
jam.traffic=incomingAll.map(stalled);
const stalledActors=jam.traffic.map(snapshot);
const initial=E.courtesyClaims(jam,stalledActors,0,.05);
assert.ok(initial[equalNode.id]);const owner=initial[equalNode.id].owner;
assert.equal(E.courtesyClaims(jam,[...stalledActors].reverse(),.05,.05)[equalNode.id].owner,owner);
const human=E.fresh(B);const third=stalledActors[3];
assert.equal(E.courtesyClaims(human,[...stalledActors.slice(0,3),{...third,n:null,id:"player"}],0,.05)[equalNode.id],undefined);
const moving=E.fresh(B);
assert.equal(E.courtesyClaims(moving,[...stalledActors.slice(0,3),{...third,v:5}],0,.05)[equalNode.id],undefined);
const blocked=E.fresh(B);const blockers=incomingAll.map((q,i)=>actor(E.straightExit(q.r,q.dir),7,0,"block-"+i));
assert.equal(E.courtesyClaims(blocked,[...stalledActors,...blockers],0,.05)[equalNode.id],undefined);
// Start physics from a clean state: no pre-existing grant or seeded waiting timer.
const originals=new Map(jam.traffic.map(n=>[n.id,n.road]));
jam.junctionClaims=Object.create(null);for(const n of jam.traffic)n.courtesyWait=0;
for(let i=0;i<40;i++){E.advanceWorld(jam,.05);jam.traffic=jam.traffic.filter(n=>originals.has(n.id));}
assert.ok(jam.traffic.find(n=>n.id===owner).d!==incomingAll.find(q=>q.r.id===originals.get(owner)).r.len-6);
for(const n of jam.traffic.filter(n=>n.id!==owner)){assert.equal(n.road,originals.get(n.id));assert.ok(n.v<.15,"waiting cars must not launch together");}
const passed=new Set();
for(let i=0;i<1000;i++){E.advanceWorld(jam,.05);jam.traffic=jam.traffic.filter(n=>originals.has(n.id));for(const n of jam.traffic)if(n.road!==originals.get(n.id))passed.add(n.id);if(passed.size===4)break;}
assert.equal(passed.size,4,"four stopped vehicles should eventually clear the junction");
console.log("PASS: four-way courtesy fallback, stable grant, blocked-exit and human/moving-approach safeguards, sequential release.");


{
 const node=E.nodes.find(n=>n.type==="roundabout"&&n.edges.some(r=>!r.feature.roundabout));
 const arm=node.edges.find(r=>!r.feature.roundabout),entry=incoming(node,arm);
 const before=node.edges.find(r=>r.feature.roundabout&&r.B===node),earlier=before.A.edges.find(r=>r.feature.roundabout&&r.B===before.A),after=node.edges.find(r=>r.feature.roundabout&&r.A===node);
 const circulating={...E.lane(earlier,1,earlier.len-1),id:"ring-priority",kind:"car",road:earlier.id,dir:1,v:5,length:4.5};
 assert.ok(E.ringDistance(node,circulating,true)>before.len);
 assert.equal(E.junctionReason(arm,entry.dir,arm.len-9,3,[circulating],"player",null,4.5,0),"priority");
 const departing={...E.lane(after,1,after.len-.1),id:"ring-out",kind:"car",road:after.id,dir:1,v:5,length:4.5};
 assert.equal(E.ringEntryReason(arm,entry.dir,arm.len-9,3,[departing],"player"),"occupied");
 const waitArm=actor(entry,arm.len-6,0,"waiting-arm");
 assert.equal(E.junctionReason(before,1,before.len-1,3,[waitArm],"ring",null,4.5,0),null);
 const leader=E.ringLeader(earlier,E.lane(earlier,1,earlier.len-1),[departing],"ring",4.5);
 assert.ok(leader&&leader.centre>10&&leader.centre<20);
 assert.equal(E.ringEntryReason(arm,entry.dir,arm.len-9,3,[],"player"),null);
 const game=E.fresh(B);Object.assign(game,E.lane(arm,entry.dir,arm.len-35));game.a=entry.a;
 const car={id:"ring-car",kind:"car",road:earlier.id,dir:1,d:1,v:4,wait:0,color:"#789",ringEntry:arm.id,ringSteps:4};
 const waiting={id:"wait-arm",kind:"car",road:arm.id,dir:entry.dir,d:arm.len-6,v:0,wait:0,color:"#789"};
 game.traffic=[car,waiting];
 let crossed=false;for(let i=0;i<180;i++){E.advanceWorld(game,.05);game.traffic=game.traffic.filter(n=>n.id==="ring-car"||n.id==="wait-arm");if(car.road!==earlier.id)crossed=true;}
 assert.ok(crossed,"ring car must progress despite waiting entry");
 const probe={id:"route-probe",kind:"car",road:arm.id,dir:entry.dir,d:arm.len-1,ringSteps:0};
 let choice=E.plannedExit(probe,entry,0);assert.ok(choice.r.feature.roundabout);
 let steps=0;while(choice.r.feature.roundabout&&steps<20){probe.road=choice.r.id;probe.dir=1;probe.ringSteps=++steps;choice=E.plannedExit(probe,choice,0);}
 assert.ok(choice&&!choice.r.feature.roundabout&&steps<20,"NPC must choose a connected exit");
}
console.log("PASS: roundabout priority across chords, arc-length following, circulating NPC progress and connected exits.");


 // Returning from an overtake must wait for a safe gap in the destination lane.
 {
  const p=E.lane(passRoad,1,150,-passRoad.width*.25);
  const car=(id,d,v,offset=passRoad.width*.25)=>({...E.lane(passRoad,1,d,offset),id,kind:"car",road:passRoad.id,dir:1,v,length:4.5});
  assert.equal(E.returnLaneClear(passRoad,1,p,[car("alongside",151,10)],"merge",10),false);
  assert.equal(E.returnLaneClear(passRoad,1,p,[car("fast-rear",115,25)],"merge",10),false);
  assert.equal(E.returnLaneClear(passRoad,1,p,[car("slow-front",177,2)],"merge",15),false);
  assert.equal(E.returnLaneClear(passRoad,1,p,[car("far",80,10)],"merge",10),true);
  assert.equal(E.returnLaneClear(passRoad,1,p,[car("left",151,10,-passRoad.width*.25)],"merge",10),true);
  const game=E.fresh(B);Object.assign(game,E.lane(passRoad,1,90));game.a=E.direct(passRoad,1).a;
  const merging={id:"merge",kind:"car",road:passRoad.id,dir:1,d:150,v:10,wait:0,lateral:-passRoad.width*.25,pass:{id:"passed",age:5,returning:true},signal:1};
  const blocking={id:"blocking",kind:"car",road:passRoad.id,dir:1,d:151,v:10,wait:0};
  game.traffic=[merging,blocking];E.advanceWorld(game,.05);
  assert.equal(merging.lateral,-passRoad.width*.25);assert.ok(merging.pass&&merging.signal===1);
  game.traffic=[merging];E.advanceWorld(game,.05);
  assert.ok(merging.lateral>-passRoad.width*.25,"merge resumes only after the destination lane clears");
 }
 console.log("PASS: safe return after overtaking, front/rear closing speed and actual NPC merge hold/resume.");


// Art. 24(1): check the leading vehicle's intention and the rear approach
// before entering the left lane; exercise both player and real NPC physics.
{
 const r=passRoad,p=E.lane(r,1,150);
 const a=(id,d,v,signal=0,offset=r.width*.25)=>({...E.lane(r,1,d,offset),id,kind:"car",road:r.id,dir:1,v,signal});
 const lead=a("lead",170,5);
 assert.equal(E.passStartBlocked(r,1,p,[lead],"me",15,lead),null);
 assert.equal(E.passStartBlocked(r,1,p,[lead],"me",15,{...lead,signal:-1}),"ahead-signal");
 assert.equal(E.passStartBlocked(r,1,p,[lead],"me",15,{...lead,signal:1}),"ahead-signal");
 assert.equal(E.passStartBlocked(r,1,p,[lead,a("rear",100,25,-1)],"me",15,lead),"rear-pass");
 assert.equal(E.passStartBlocked(r,1,p,[lead,a("rear",130,18,0,-r.width*.25)],"me",15,lead),"rear-pass");
 assert.equal(E.passStartBlocked(r,1,p,[lead,a("rear",130,18)],"me",15,lead),null);
 assert.equal(E.passStartBlocked(r,1,p,[lead,a("far",30,18,-1)],"me",15,lead),null);
 const game=passGame();game.traffic[0].signal=1;
 E.playerPass(game,E.locate(game.x,game.y,game.a),.05);
 assert.ok(!game.pass&&game.passWarning.includes("sygnalizuje manewr"));
 const rearGame=passGame();rearGame.traffic.push({id:"rear",kind:"car",road:r.id,dir:1,d:100,v:25,signal:-1,wait:0});
 E.playerPass(rearGame,E.locate(rearGame.x,rearGame.y,rearGame.a),.05);
 assert.ok(!rearGame.pass&&rearGame.passWarning.includes("z tyłu"));
 const npcProbe=(indicated,rear)=>{
  const g=E.fresh(B);Object.assign(g,E.lane(r,1,65));g.a=E.direct(r,1).a;g.worldT=100.1;
  const n={id:"probe",kind:"car",road:r.id,dir:1,d:150,v:12,wait:0};
  g.traffic=[n,{id:"lead",kind:"car",road:r.id,dir:1,d:172,v:4,signal:indicated,wait:0}];
  if(rear)g.traffic.push({id:"rear",kind:"car",road:r.id,dir:1,d:100,v:25,signal:-1,wait:0});
  E.advanceWorld(g,.05);return n;
 };
 assert.ok(npcProbe(0,false).pass,"NPC starts when safe");
 assert.ok(!npcProbe(1,false).pass,"NPC respects leader's signal");
 assert.ok(!npcProbe(0,true).pass,"NPC respects rear overtaking vehicle");
}
console.log("PASS: overtaking initiation, front indicators, rear closing distance, player warnings and autonomous NPC decisions.");


// Predict the complete overtaking window, rather than only a fixed exclusion radius.
{
 const r=passRoad, p=E.lane(r,1,150);
 const car=(id,d,v,dir=1)=>({...E.lane(r,dir,dir===1?d:r.len-d),id,kind:"car",road:r.id,dir,v,length:4.5});
 const lead=car("lead",175,4);
 assert.equal(E.passSpace(r,1,p,[lead],"me",15,lead),null);
 assert.equal(E.passSpace(r,1,p,[lead],"me",5,lead),"speed");
 assert.equal(E.passSpace(r,1,p,[lead,car("fast-opposite",320,25,-1)],"me",15,lead),"approach");
 assert.equal(E.passSpace(r,1,p,[lead,car("slow-opposite",320,2,-1)],"me",15,lead),null);
 const near=E.lane(r,1,r.len-90),last=car("last",r.len-65,4);
 assert.equal(E.passSpace(r,1,near,[last],"me",15,last),"sight");
 const reverse=E.lane(r,-1,150),reverseLead=car("reverse",r.len-175,4,-1);
 assert.equal(E.passSpace(r,-1,reverse,[reverseLead,car("reverse-opp",r.len-320,25,1)],"me",15,reverseLead),"approach");
 const game=passGame();game.traffic.push({id:"far-fast",kind:"car",road:r.id,dir:-1,d:r.len-315,v:28,wait:0});
 E.playerPass(game,E.locate(game.x,game.y,game.a),.05);
 assert.ok(!game.pass&&game.passWarning.includes("z przeciwka"));
 const endGame=E.fresh(B);Object.assign(endGame,E.lane(r,1,r.len-90));endGame.a=E.direct(r,1).a;endGame.v=15;endGame.signal=-1;
 endGame.traffic=[{id:"last",kind:"cycle",road:r.id,dir:1,d:r.len-65,v:4,wait:0}];
 E.playerPass(endGame,E.locate(endGame.x,endGame.y,endGame.a),.05);
 assert.ok(!endGame.pass&&endGame.passWarning.includes("widoczny odcinek"));
 const g=E.fresh(B);Object.assign(g,E.lane(r,1,175));g.a=r.a;g.worldT=100.1;
 const npc={id:"probe",kind:"car",road:r.id,dir:1,d:150,v:12,wait:0};
 g.traffic=[npc,{id:"lead",kind:"cycle",road:r.id,dir:1,d:175,v:4,wait:0},{id:"opposite",kind:"car",road:r.id,dir:-1,d:r.len-315,v:28,wait:0}];
 E.advanceWorld(g,.05);
 assert.ok(!npc.pass,"NPC must wait for the fast oncoming vehicle beyond the fixed radius");
}
console.log("PASS: complete overtaking window, remaining sight distance, speed difference, both directions and player/NPC warnings.");


// React to an oncoming vehicle that appears after a safe overtake starts.
{
 const r=passRoad,p=E.lane(r,1,150,-r.width*.25);
 const opp=(id,d,v)=>({...E.lane(r,-1,r.len-d),id,kind:"car",road:r.id,dir:-1,v,length:4.5});
 assert.equal(E.passThreat(r,1,p,[opp("fast",275,28)],"me",15)?.id,"fast");
 assert.equal(E.passThreat(r,1,p,[opp("slow",275,2)],"me",15),null);
 assert.equal(E.passThreat(r,1,p,[opp("behind",120,28)],"me",15),null);
 const reverse=E.lane(r,-1,150,-r.width*.25),reverseOpp={...E.lane(r,1,r.len-270),id:"opposite",kind:"car",road:r.id,dir:1,v:28};
 assert.equal(E.passThreat(r,-1,reverse,[reverseOpp],"me",15)?.id,"opposite");
 assert.equal(E.passThreat({...r,motorway:true},1,p,[opp("fast",275,28)],"me",15),null);
 const player=passGame();E.playerPass(player,E.locate(player.x,player.y,player.a),.05);
 assert.ok(player.pass);
 player.traffic=[{id:"slow",kind:"cycle",road:r.id,dir:1,d:210,v:4,wait:0},{id:"incoming",kind:"car",road:r.id,dir:-1,d:r.len-270,v:28,wait:0}];
 E.playerPass(player,E.locate(player.x,player.y,player.a),.05);
 assert.ok(player.pass.aborting&&player.passDanger.includes("wróć na prawy pas"));
 player.traffic[0].d=151;
 E.playerPass(player,E.locate(player.x,player.y,player.a),.05);
 assert.ok(player.passDanger.includes("prawy pas zajęty"));
 Object.assign(player,E.lane(r,1,150,r.width*.25));E.playerPass(player,E.locate(player.x,player.y,player.a),.05);
 assert.equal(player.pass,null);assert.equal(player.passDanger,"");
 const probe=(blocked)=>{
  const g=E.fresh(B);Object.assign(g,E.lane(r,1,75));g.a=r.a;g.worldT=100.1;
  const n={id:"probe",kind:"car",road:r.id,dir:1,d:150,v:15,wait:0,lateral:-r.width*.25,pass:{id:"lead",age:2},signal:-1};
  g.traffic=[n,{id:"lead",kind:"car",road:r.id,dir:1,d:blocked?151:210,v:4,wait:0},{id:"incoming",kind:"car",road:r.id,dir:-1,d:r.len-270,v:28,wait:0}];
  E.advanceWorld(g,.05);return n;
 };
 const free=probe(false);
 assert.ok(free.pass?.aborting&&free.signal===1&&free.lateral>-r.width*.25);
 assert.ok(free.v<=15);
 const blocked=probe(true);
 assert.ok(blocked.pass?.aborting&&blocked.signal===1);
 assert.equal(blocked.lateral,-r.width*.25);assert.ok(blocked.v<15);
 assert.ok(html.includes("warning=g.passDanger||"),"urgent warning has priority over past events");
}
console.log("PASS: emerging oncoming danger, safe abort, occupied return lane, braking and emergency HUD priority.");

// Oncoming traffic along a connected woodland bend, in both travel directions.
{
 const pair=E.roads.flatMap(r=>[1,-1].map(dir=>({r,dir,q:E.direct(r,dir)}))).find(({r,q,dir})=>!r.oneway&&!r.urban&&r.len>500&&q.to.edges.length===2&&E.passCorridor(r,dir,E.lane(r,dir,r.len-200)).bend);
 assert.ok(pair,"real authored bend");
 for(const reverse of [false,true]){
  const initial=E.passCorridor(pair.r,pair.dir,E.lane(pair.r,pair.dir,pair.r.len-200));
  const continuation=[...initial.legs.values()][1];
  const r=reverse?continuation.r:pair.r,dir=reverse?-continuation.dir:pair.dir;
  const p=E.lane(r,dir,r.len-130,-r.width*.25),c=E.passCorridor(r,dir,p);
  const next=[...c.legs.values()][1];assert.ok(c.bend&&next);
  const opponent={...E.lane(next.r,-next.dir,next.r.len-15),id:"bend-opp",road:next.r.id,dir:-next.dir,v:28,kind:"car"};
  assert.equal(E.passThreat(r,dir,p,[opponent],"me",15)?.id,"bend-opp");
  assert.ok(Math.abs(E.passThreat(r,dir,p,[opponent],"me",15).gap-(145-4.5))<1);
  assert.equal(E.passThreat(r,dir,p,[{...opponent,v:1}],"me",15),null);
  assert.equal(E.passThreat(r,dir,p,[{...opponent,dir:next.dir}],"me",15),null);
  assert.equal(E.passThreat(r,dir,p,[{...opponent,road:-1}],"me",15),null);
  const lead={...E.lane(r,dir,r.len-105),id:"lead",road:r.id,dir,v:3,kind:"cycle"};
  const farther=E.lane(r,dir,r.len-220,-r.width*.25);
  const lead2={...E.lane(r,dir,r.len-195),id:"lead2",road:r.id,dir,v:3,kind:"cycle"};
  assert.equal(E.passSpace(r,dir,farther,[lead2],"me",15,lead2),null);
  assert.equal(E.passSpace(r,dir,farther,[lead2,opponent],"me",15,lead2),"approach");
  assert.equal(E.passSpace(r,dir,p,[lead],"me",15,lead),"sight");
  const g=E.fresh(B);Object.assign(g,p);g.a=E.direct(r,dir).a;g.v=15;g.signal=-1;g.pass={id:"lead",age:1,road:r.id};
  g.traffic=[{id:"lead",kind:"cycle",road:r.id,dir,d:r.len-70,v:3,wait:0},{id:"bend-opp",kind:"car",road:next.r.id,dir:-next.dir,d:next.r.len-15,v:28,wait:0}];
  E.playerPass(g,E.locate(g.x,g.y,g.a),.05);assert.ok(g.pass?.aborting&&g.passDanger.includes("z przeciwka"));
  const n={id:"probe",kind:"car",road:r.id,dir,d:r.len-130,v:15,wait:0,lateral:-r.width*.25,pass:{id:"lead",age:1},signal:-1};
  Object.assign(g,E.lane(r,dir,r.len-200));g.a=E.direct(r,dir).a;g.v=0;g.worldT=100.1;g.traffic.push(n);
  E.advanceWorld(g,.05);assert.ok(n.pass?.aborting&&n.signal===1);
 }
}
console.log("PASS: connected bend oncoming traffic, conservative sight margin, both directions, player and NPC abort.");


 // P-4 at authored crest zones: both directions, prediction and NPC/player.
 {
  const crests=E.roads.filter(r=>r.crest);
  assert.ok(crests.length>=10,"crest coverage");
  assert.equal(new Set(crests.map(r=>r.name)).size,crests.length);
  assert.ok(crests.every(r=>!r.oneway&&!r.urban&&r.crest.start>150&&r.crest.end<r.len-150));
  const r=crests[0];
  for(const dir of [1,-1]){
   const start=dir===1?r.crest.start:r.len-r.crest.end,end=dir===1?r.crest.end:r.len-r.crest.start;
   const car=(id,d,v)=>({...E.lane(r,dir,d),id,road:r.id,dir,v,kind:"car"});
   assert.equal(E.markingAhead(r,dir,start-80),80);
   assert.equal(E.markingAhead(r,dir,start+1),0);
   assert.equal(E.markingAhead(r,dir,end+1),Infinity);
   assert.equal(E.passZone(r,dir,start+1),false);
   assert.equal(E.passZone(r,dir,end+20),true);
   const leader=car("lead",start-55,4);
   assert.equal(E.passSpace(r,dir,E.lane(r,dir,start-80),[leader],"me",15,leader),"marking");
   const farLead=car("lead",start-275,4);
   assert.equal(E.passSpace(r,dir,E.lane(r,dir,start-300),[farLead],"me",15,farLead),null);
   const g=E.fresh(B);Object.assign(g,E.lane(r,dir,start-80));g.a=E.direct(r,dir).a;g.v=15;g.signal=-1;
   g.traffic=[{id:"lead",kind:"car",road:r.id,dir,d:start-55,v:4,wait:0}];
   E.playerPass(g,E.locate(g.x,g.y,g.a),.05);
   assert.ok(!g.pass&&g.passWarning.includes("P-4"),"player start "+dir+" "+g.passWarning);
   Object.assign(g,E.lane(r,dir,start-40,-r.width*.25));g.pass={id:"lead",road:r.id,age:1};
   g.traffic[0].d=start-5;
   E.playerPass(g,E.locate(g.x,g.y,g.a),.05);
   assert.ok(g.pass?.aborting&&g.passDanger.includes("P-4"),"player abort "+dir+" "+g.passDanger);
   const probe=blocked=>{
    const q=E.fresh(B);Object.assign(q,E.lane(r,dir,start-100));q.a=E.direct(r,dir).a;q.v=0;q.worldT=100.1;
    const n={id:"probe",kind:"car",road:r.id,dir,d:start-40,v:15,wait:0,lateral:-r.width*.25,pass:{id:"lead",age:1},signal:-1};
    q.traffic=[n,{id:"lead",kind:"car",road:r.id,dir,d:blocked?start-39:start+50,v:4,wait:0}];
    E.advanceWorld(q,.05);return n;
   };
   const n=probe(false);
   assert.ok(n.pass?.aborting&&n.signal===1&&n.lateral>-r.width*.25,"NPC clear "+dir+" "+JSON.stringify(n));
   const blocked=probe(true);
   assert.ok(blocked.pass?.aborting&&blocked.signal===1&&blocked.v<15,"NPC occupied "+dir+" "+JSON.stringify(blocked));
   assert.equal(blocked.lateral,-r.width*.25);
  }
  assert.ok(html.includes("mark(start,end,-.12,[]);mark(start,end,.12,[])"));
 }
 console.log("PASS: P-4 crest zones, prediction, both directions, player warning and actual NPC abort.");
 // Wheel contact, not just being left of centre; independent of overtaking state.
 {
  const r=E.roads.find(r=>r.crest),mid=(r.crest.start+r.crest.end)/2;
  for(const dir of [1,-1]){
   const d=dir===1?mid:r.len-mid,a=E.direct(r,dir).a;
   const position=(lateral,at=d)=>({...E.lane(r,dir,at,lateral),a});
   const g=E.fresh(B),legal=position(r.width*.25),touch=position(.85),left=position(-r.width*.25);
   Object.assign(g,legal);assert.equal(E.p4Contact(r,g,legal),false);
   Object.assign(g,touch);assert.ok(E.p4Contact(r,g,legal));assert.ok(E.p4Contact(r,g,touch));
   E.assessP4(g,legal,E.locate(legal.x,legal.y,a),E.locate(g.x,g.y,a));
   assert.equal(g.events.filter(e=>e.msg.includes("Najechanie lub")).length,1);assert.equal(g.score,85);assert.ok(g.markingWarning.includes("P-4"));
   E.assessP4(g,touch,E.locate(g.x,g.y,a),E.locate(g.x,g.y,a));assert.equal(g.score,85);
   Object.assign(g,left);assert.ok(E.p4Contact(r,g,touch));
   E.assessP4(g,touch,E.locate(touch.x,touch.y,a),E.locate(g.x,g.y,a));assert.equal(g.score,85);
   const farther=position(-r.width*.25,d+2);Object.assign(g,farther);
   E.assessP4(g,left,E.locate(left.x,left.y,a),E.locate(g.x,g.y,a));assert.equal(g.markingContact,null);
   Object.assign(g,legal);assert.ok(E.p4Contact(r,g,farther),"swept tyres cannot skip a line");
   E.assessP4(g,farther,E.locate(farther.x,farther.y,a),E.locate(g.x,g.y,a));assert.equal(g.events.filter(e=>e.msg.includes("Najechanie lub")).length,2);
   const before=dir===1?r.crest.start-10:r.len-r.crest.end-10;
   const off1=position(r.width*.25,before),off2=position(-r.width*.25,before);Object.assign(g,off2);
   assert.equal(E.p4Contact(r,g,off1),false,"no paint outside finite zone");
   const clean=E.fresh(B);Object.assign(clean,position(r.width*.25));clean.v=10;clean.mode="keyboard";E.step(clean,{gas:true},.025,false);assert.ok(!clean.events.some(e=>e.msg.includes("Najechanie lub")));
   const real=E.fresh(B);Object.assign(real,position(.85));real.v=2;real.mode="keyboard";E.step(real,{gas:true},.025,false);assert.ok(real.events.some(e=>e.msg.includes("Najechanie lub")));assert.ok(real.markingWarning.includes("P-4"));
   const stopped=E.fresh(B);Object.assign(stopped,position(.85));E.step(stopped,{},.025,false);assert.ok(!stopped.events.some(e=>e.msg.includes("Najechanie lub")));
  }
  assert.ok(html.includes('g.markingWarning||""'));
 }
 console.log("PASS: P-4 finite swept tyre contacts, both directions, single incident, legal lane, stationary vehicle and HUD warning.");

// Speed assistance: held accelerator, deliberate override, braking and re-arm.
{
 const q=E.fresh(B);const r=E.roads.find(r=>r.len>1000&&!r.oneway&&E.R.speedLimit(r.tag,E.vehicle(B))===90&&!r.feature.closed&&!r.station&&!r.feature.parking);
 assert.ok(r);Object.assign(q,E.lane(r,1,100));q.a=r.a;q.v=90/3.6-.1;
 for(let i=0;i<100;i++)E.step(q,{gas:true},.025,false);
 assert.ok(Math.abs(q.v-25)<1e-7&&q.gasReady&&!q.gasManual);
 E.step(q,{},.025,false);E.step(q,{gas:true},.025,false);
 assert.ok(q.gasManual);for(let i=0;i<20;i++)E.step(q,{gas:true},.025,false);
 assert.ok(q.v>25);
 for(let i=0;i<30;i++)E.step(q,{brake:true},.025,false);
 assert.ok(!q.gasManual&&q.v<25);for(let i=0;i<200;i++)E.step(q,{gas:true},.025,false);
 assert.ok(Math.abs(q.v-25)<1e-7&&!q.gasManual);
 q.gasRepress=true;E.step(q,{gas:true},.025,false);assert.ok(q.gasManual&&q.v>25&&!q.gasRepress);
 assert.ok(html.includes('label for="vehicle"')&&html.includes('id="vehicle"')&&html.includes(".stage>.map-surface{position:absolute;inset:0;width:100%;height:100%}"));
 assert.ok(!html.includes("urbanLabel(")&&!html.includes("ctx.fillText(label,mid[0],mid[1])"));
}
 // Damaged moving vehicle remains until the tow truck loads it.
{
 const q=E.fresh(B),r=E.locate(q.x,q.y,q.a).r,n={id:"wreck-test",road:r.id,dir:1,d:Math.min(r.len-10,30),kind:"car",v:12,color:"#888888"};
 q.traffic=[n];assert.ok(E.startAccident(q,{x:q.x,y:q.y,a:q.a},()=>0,n));assert.ok(n.crashed&&n.v===0);
 for(let i=0;i<3;i++){assert.ok(E.answerAccident(q,q.accident.orders[i].indexOf(0)));assert.ok(E.nextAccidentQuestion(q));}
 E.tickAccident(q,2);assert.ok(!q.traffic.includes(n)&&E.accidentVehicles(q).some(o=>o.n.kind==="tow"));
 const before=E.accidentVehicles(q).find(o=>o.n.id===n.id);assert.ok(before&&!before.n.towed);
 E.tickAccident(q,1);const after=E.accidentVehicles(q).find(o=>o.n.id===n.id);assert.ok(after&&!after.n.towed&&!q.accident.wreck.loaded);assert.ok(Math.hypot(after.p.x-before.p.x,after.p.y-before.p.y)<.01,"wreck stays in place while the truck arrives");
}
// Progressive steering: short press, held turn, speed sensitivity and centring.
{
 const make=()=>{const g=E.fresh(B);g.v=50/3.6;g.mode="keyboard";return g;};
 const g=make(),a=g.a;E.step(g,{gas:true,right:true},.025,false);assert.ok(Math.abs(E.ang(g.a-a))<.001);
 for(let i=0;i<3;i++)E.step(g,{gas:true,right:true},.025,false);
 const tap=Math.abs(E.ang(g.a-a));assert.ok(tap>0&&tap<.015);
 for(let i=0;i<8;i++)E.step(g,{gas:true},.025,false);assert.ok(Math.abs(g.steering)<1e-9);
 const stable=g.a;E.step(g,{gas:true},.025,false);assert.ok(Math.abs(E.ang(g.a-stable))<1e-9);
 const q=make(),b=q.a;for(let i=0;i<30;i++)E.step(q,{gas:true,right:true},.025,false);assert.ok(Math.abs(E.ang(q.a-b))>tap*5);
 const left=make();E.step(left,{gas:true,left:true},.025,false);assert.ok(left.steering<0);
}
 // Camera yaw follows the shortest arc without frame-rate-dependent easing.
{
 const start=E.cameraFollow(null,0,0,true),target=Math.PI/2;
 const run=(steps,dt)=>{let state=start;for(let i=0;i<steps;i++)state=E.cameraFollow(state,target,dt,true);return state;};
 const a=run(30,1/30),b=run(60,1/60),c=run(120,1/120);
 assert.ok(Math.abs(a.angle-b.angle)<1e-9&&Math.abs(b.angle-c.angle)<1e-9);
 assert.ok(Math.abs(a.velocity-b.velocity)<1e-9&&Math.abs(a.angle-target)<.001);
 let state=E.cameraFollow(null,Math.PI-.02,0,true),before=state.angle;
 for(let i=0;i<30;i++){state=E.cameraFollow(state,-Math.PI+.03,1/60,true);assert.ok(Math.abs(state.angle-before)<.02);before=state.angle;}
 assert.ok(Math.abs(E.ang(state.angle-(-Math.PI+.03)))<.002);
 state=E.cameraFollow(null,0,0,true);let previous=state.angle,maxDelta=0;
 for(let i=1;i<=240;i++){const target=E.ang(i<120?i/60:(240-i)/60);state=E.cameraFollow(state,target,1/60,true);const delta=E.ang(state.angle-previous);maxDelta=Math.max(maxDelta,Math.abs(delta));assert.ok(Number.isFinite(state.angle)&&Math.abs(delta)<.025);previous=state.angle;}
 assert.ok(maxDelta>0&&Math.abs(E.ang(state.angle))<.20);
 assert.ok(html.includes(".stage>.map-surface{position:absolute;inset:0;width:100%;height:100%}")&&html.includes(".left-panel .sign-panel{position:absolute;top:12px;right:12px")&&html.includes(".stage>.dash{position:absolute;inset:auto 12px 12px 12px"));
}
console.log("PASS: continuous mobile camera yaw, shortest angle, FPS invariance, direction reversal and desktop column markup.");
// Camera projection is visual only; world coordinates, distances and physics stay unchanged.
{
 const c=E.cameraView(100,200,0,390,510,4.5),p=c.project(100,200),forward=c.project(130,200),right=c.project(100,205),roof=c.project(100,200,3);
 assert.ok(p[1]>255&&p[1]<510);
 assert.ok(forward[1]<p[1]);assert.ok(right[0]>p[0]);assert.ok(roof[1]<p[1]);
 assert.ok(c.scaleAt(130,200)<c.scaleAt(100,200));
 const north=E.cameraView(100,200,Math.PI/2,390,510,4.5);
 assert.ok(north.project(100,230)[1]<north.project(100,200)[1]);
 assert.ok(north.project(95,200)[0]>north.project(100,200)[0]);
 const top=E.cameraView(100,200,0,390,510,4.5,false);
 assert.equal(top.project(100,200)[0],195);assert.equal(top.project(100,200)[1],255);
 assert.equal(top.project(101,200)[0],199.5);
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const [w,h] of [[390,510],[1280,720],[320,240]]){
  const view=E.cameraView(100,200,a,w,h,2.4);
  assert.ok(view.project(100,200).every(Number.isFinite));assert.ok(view.radius>0);
 }
}
// Emergency training scenarios: real simulation seconds, occupied spawn, safe corridor.
{
 const road=E.roads.find(r=>r.len>500&&r.width>=8&&!r.station&&!r.ramp&&!r.oneway&&!r.feature.roundabout&&!r.feature.closed&&!r.feature.narrow&&!r.feature.bridge&&!r.feature.underpass);
 assert.ok(road);
 const g=E.fresh(B);Object.assign(g,E.lane(road,1,220));g.a=road.a;g.v=0;g.worldT=100.1;
 g.t=599.99;assert.equal(E.maybeEmergency(g),null);g.t=600;
 const police=E.maybeEmergency(g);assert.ok(police&&police.kind==="emergency");assert.equal(E.rescueInfo(police).label,"POLICJA");assert.equal(g.emergencyNext,1200);assert.equal(g.traffic.length,1);
 assert.equal(E.emergencyApproach(g).label,"POLICJA");assert.ok(E.emergencyApproach(g).gap>40);assert.equal(E.maybeEmergency(g),null);
 g.traffic=[];g.t=1200;const ambulance=E.maybeEmergency(g);assert.equal(E.rescueInfo(ambulance).label,"KARETKA");g.traffic=[];g.t=1800;const fire=E.maybeEmergency(g);assert.equal(E.rescueInfo(fire).label,"STRAŻ POŻARNA");assert.ok(E.actorLength(fire)>E.actorLength(police));
 g.traffic=[];g.t=2400;g.traffic.push({...police,kind:"car",id:"occupied"});assert.equal(E.maybeEmergency(g),null);assert.equal(g.emergencyNext,2408);
 const n={id:"yield",kind:"car",road:road.id,dir:1,d:220,lateral:road.width*.25,v:6},p=E.npcPoint(n),a={...E.lane(road,1,190),id:"rescue",kind:"emergency",road:road.id,dir:1,v:10,n:police};
 const y=E.rescueYield(road,n,p,[a]);assert.ok(y&&y.desired>n.lateral&&y.target===0);
 assert.equal(E.rescueYield(road,n,p,[{...a,kind:"car"}]),null);
 const e={...police,d:190,v:10,lateral:road.width*.25},ep=E.npcPoint(e);
 const blocking={...E.lane(road,1,215,0.2),id:"block",kind:"car",road:road.id,dir:1,v:0,length:4.6};
 assert.equal(E.rescueCorridor(road,e,ep,[blocking],road.len-e.d),false);
 const clear={...blocking,...E.lane(road,1,215,road.width/2-1)};
 assert.equal(E.rescueCorridor(road,e,ep,[clear],road.len-e.d),true);
 const opposite={...E.lane(road,-1,road.len-225,.1),id:"opposite",kind:"car",road:road.id,dir:-1,v:15};
 assert.equal(E.rescueCorridor(road,e,ep,[clear,opposite],road.len-e.d),false);
}
assert.ok(html.includes('class="map-surface"')&&html.includes('class="left-panel"')&&html.includes('id="rescue-alert"'));
console.log("PASS: emergency timing, all three services, occupied spawn, NPC yielding and safe corridor.");
const script=html.match(/<script>\n([\s\S]*?)<\/script>/)[1];new Function(script);
console.log("PASS: authored road graph, opposite lanes, free steering, category limits, traffic, refuelling, reserve, point rules and compact UI markup.");

const posted=[],messageHandlers={},documentHandlers={},elements=new Map(),controls=[];
const canvasStats={fills:0,images:0,rasterUploads:0,labels:[]};
const canvasContext=new Proxy({measureText(text){return {width:String(text).length*8};},createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};},putImageData(){canvasStats.rasterUploads++;},drawImage(){canvasStats.images++;},fill(){canvasStats.fills++;},fillText(t){canvasStats.labels.push(String(t));}},{get(o,k){return o[k]??(()=>{})},set(o,k,v){o[k]=v;return true}});
function element(id){return {id,value:"",textContent:"",innerHTML:"",hidden:false,disabled:false,style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},children:[],append(...c){this.children.push(...c);},replaceChildren(...c){this.children=c;},setAttribute(){},handlers:{},addEventListener(type,fn){this.handlers[type]=fn;},setPointerCapture(){},blur(){},getContext(){return canvasContext},getBoundingClientRect(){return {width:390,height:510}}};}
const doc={getElementById(id){if(!elements.has(id))elements.set(id,element(id));return elements.get(id)},createElement(){return element("")},addEventListener(type,fn){documentHandlers[type]=fn;},querySelectorAll(){return controls}};
for(const k of ["gas","left","right","brake","reverse","handbrake"]){const b=element(k);b.dataset.key=k;controls.push(b);}for(const d of [-1,1]){const b=element("sig"+d);b.dataset.signal=String(d);controls.push(b);}
const parent={postMessage(m,origin){posted.push(m)}},win={parent,PointerEvent:function(){},addEventListener(type,fn){messageHandlers[type]=fn}};
let nextFrame;const loc={origin:"https://trenerki.com"},nav={share:async()=>{}};
// Expose projection only inside this test's synthetic browser, not in production.
const testedScript=script.replace('mapProjection=m;', 'mapProjection=m;window.testMapProjection=m;').replace('canvas.dataset.camera="3d";', 'window.testChaseCamera=camera;window.testChasePose=pose;canvas.dataset.camera="3d";')
 .replace('a.putImageData(pixels,0,0);lightSprites.set(kind,c);','a.putImageData(pixels,0,0);(window.testLightTextures??=[]).push({kind,image:pixels});lightSprites.set(kind,c);');
assert.notEqual(testedScript,script);
// This UI exercise selects every vehicle in the same bay. Keep the
// clock in its free interval. A marked crossing passes through the
// longer trailer's envelope, so also exercise the occupied interval.
{
 const rig=E.R.vehicles.findIndex(v=>v.cat==="C1+E"&&!v.price);
 const scene=E.fresh(E.defaultVehicle,false,"city");
 scene.roadQuiz=null;scene.worldT=Date.parse("2026-12-31T15:22:42.350Z")/1000;
 const before=scene.index;
 const candidate={...scene,index:rig,trailerState:null};
 assert(E.playerContacts(scene,[],candidate).some(c=>c.victim?.kind==="pedestrian"),"pedestrian behind trailer");
 assert.equal(E.switchVehicle(scene,rig),false,"never materialise a trailer on a pedestrian");
 assert.equal(scene.index,before);
 scene.worldT+=10;
 assert.equal(E.switchVehicle(scene,rig),true,"crossing clear again");
}
class SelectionClock extends Date{static now(){return Date.parse('2026-12-31T15:22:50Z');}}
const mountGame=new Function("Date","worldEngine","document","window","location","navigator","localStorage","matchMedia","ResizeObserver","devicePixelRatio","requestAnimationFrame","setInterval","clearInterval",testedScript);
const startGame=mountGame.bind(null,Date);
const realWeatherAt=E.weatherAt;E.weatherAt=()=>realWeatherAt(new Date(2026,11,7,12));
mountGame(SelectionClock,()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
assert.ok(posted.some(m=>m.type==="trenerki-driving-ready"));
assert.ok(!html.includes('id="go"'));assert.ok(controls.every(b=>b.disabled));
messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
 doc.getElementById("road-quiz-0").onclick();
assert.ok(controls.every(b=>!b.disabled));
await doc.getElementById("share").onclick();await doc.getElementById("share").onclick();
const saves=posted.filter(m=>m.type==="trenerki-driving-save");
const startQuizBank=saves.at(-1).snapshot.bank-200;assert.ok(startQuizBank===5||startQuizBank===-1);assert.ok(saves.length>=1);assert.equal(saves.at(-1).snapshot.bank,200+startQuizBank);assert.equal(saves.at(-1).snapshot.shared,true);
assert.equal(doc.getElementById("share").dataset.label,"Udostępnij");assert.ok(!/<div class="tools">[^\n]*id="share"/.test(html)&&html.includes('id="settings-panel"')&&html.includes('id="share" data-label='));
const gas=controls.find(b=>b.dataset.key==="gas"),right=controls.find(b=>b.dataset.key==="right"),left=controls.find(b=>b.dataset.key==="left");
const pointer=(b,type,id)=>b.handlers[type]({pointerType:"touch",pointerId:id,button:0,preventDefault(){}});
let terrainCalls=0;const realLand=E.landAt;E.landAt=(...a)=>{terrainCalls++;return realLand(...a);};
nextFrame(100);const firstTiles=terrainCalls;terrainCalls=0;nextFrame(125);assert.ok(firstTiles>5&&terrainCalls<firstTiles*.3,"stationary terrain reused");E.landAt=realLand;
pointer(gas,"pointerdown",1);pointer(right,"pointerdown",2);
for(let t=150;t<=650;t+=50)nextFrame(t);
messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-save-now",mode:"journey"}});
const steered=posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot.game;
assert.ok(steered.dist>0&&E.ang(steered.a+Math.PI/2)>0,"gas starts and concurrent right touch steers");
pointer(gas,"pointerup",1);pointer(right,"pointerup",2);
const key=code=>({code,target:{tagName:"BODY"},repeat:false,preventDefault(){}});
documentHandlers.keydown(key("ArrowUp"));documentHandlers.keydown(key("ArrowLeft"));
for(let t=700;t<=1100;t+=50)nextFrame(t);
documentHandlers.keyup(key("ArrowLeft"));documentHandlers.keyup(key("ArrowUp"));
messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-save-now",mode:"journey"}});
const second=posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot.game;
assert.ok(second.dist>steered.dist&&E.ang(second.a-steered.a)<0,"keyboard gas and left also work");
assert.ok(doc.getElementById("sign-ahead").textContent.length>0);assert.ok(doc.getElementById("coach").textContent.length>0);assert.equal(doc.getElementById("map-state").hidden,true);
// A complete touch tap between physics frames must still reach the engine.
const originalStep=E.step,shortInputs=[];
E.step=(g,k,dt,withTraffic)=>{shortInputs.push({...k});return originalStep(g,k,dt,withTraffic);};
pointer(gas,"pointerdown",71);pointer(right,"pointerdown",72);pointer(right,"pointerup",72);
nextFrame(1150);nextFrame(1200);
assert.ok(shortInputs.some(k=>k.gas&&k.right),"sub-frame steering tap was lost");
assert.ok(shortInputs.some(k=>k.gas&&!k.right),"tap must expire while accelerator stays held");
pointer(gas,"pointerup",71);E.step=originalStep;
assert.ok(!html.includes('id="view"')&&!html.includes('$("view")'));assert.ok(doc.getElementById("gas-mode").textContent.length>0);
// The toolbar, camera projection and saved preference must agree at each new level.
{
 const button=doc.getElementById("zoom"),map=doc.getElementById("map"),scales=[];
 for(const level of [3,4,5,1,2]){
  button.onclick();nextFrame(1200);
  const camera=win.testChaseCamera,pose=win.testChasePose;
  assert.ok(camera&&pose&&camera.eye.z>0&&camera.viewDepth(pose.x,pose.y)>camera.near,"actual chase camera stays in perspective");
  assert.equal(map.dataset.camera,"3d");assert.equal(map.dataset.zoom,String(level-1));
  const base=camera.project(pose.x,pose.y,0),head=camera.project(pose.x,pose.y,1.7);
  assert.ok(head[1]<base[1],"vertical body projects above road");
  const ahead=camera.project(pose.x+30*Math.cos(pose.a),pose.y+30*Math.sin(pose.a),0);
  assert.ok(ahead[1]<base[1],"road recedes toward horizon");
  scales.push(camera.scaleAt(pose.x,pose.y));
  assert.equal(button.textContent,"Zoom "+level+"/5");
  assert.equal(posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot.zoom,level-1);
 }
 assert.ok(scales[0]<scales[1]&&scales[1]<scales[2]&&scales[3]<scales[4]&&scales[4]<scales[0],"all five actual perspective zooms are ordered");
}
// Overview can open/zoom/close without resetting the journey. Physical controls remain usable.
doc.getElementById("map-toggle").onclick();assert.equal(doc.getElementById("overview").hidden,false);
assert.ok(doc.getElementById("overview-position").textContent.includes("X "));
// Click a real fuel-station marker on the overview. No teleport or reset.
const mapStation=E.stations[0],fullMap=win.testMapProjection,mark=fullMap.project(mapStation.x,mapStation.y);
assert.ok(Math.hypot(...fullMap.unproject(...mark).map((v,i)=>v-[mapStation.x,mapStation.y][i]))<1e-6,"rotated station position must round-trip");
{const mapHeading=fullMap.heading,forward=fullMap.project(fullMap.cx+100*Math.cos(mapHeading),fullMap.cy+100*Math.sin(mapHeading));
assert.ok(Math.abs(forward[0]-195)<1e-6&&forward[1]<255,"forward must project toward the top");}
doc.getElementById("overview-canvas").onclick({clientX:mark[0],clientY:mark[1]});
assert.ok(doc.getElementById("gps-feedback").textContent.includes("Stacja paliw "+mapStation.n));assert.equal(doc.getElementById("map-go").disabled,false);
assert.equal(doc.getElementById("gps-hud").hidden,false);assert.ok(doc.getElementById("gps-arrow").innerHTML.includes("<svg")&&doc.getElementById("gps-arrow").innerHTML.includes("<path"));assert.ok(doc.getElementById("gps-distance").textContent.includes("Do celu"));
doc.getElementById("map-go").onclick();assert.equal(doc.getElementById("overview").hidden,true);assert.equal(doc.getElementById("gps-hud").hidden,false);
doc.getElementById("map-toggle").onclick();doc.getElementById("map-cancel").onclick();assert.equal(doc.getElementById("gps-hud").hidden,true);
const airportSite=E.urbanSites.find(s=>s.kind==="airport");doc.getElementById("map-place").value=String(airportSite.id);doc.getElementById("map-place").onchange();assert.ok(doc.getElementById("gps-feedback").textContent.includes(airportSite.label));doc.getElementById("map-cancel").onclick();
doc.getElementById("map-place").value="road:A2 · autostrada centralna";doc.getElementById("map-place").onchange();assert.ok(doc.getElementById("gps-feedback").textContent.includes("A2"));assert.equal(doc.getElementById("map-go").disabled,false);doc.getElementById("map-cancel").onclick();
const place=E.urbanSites.find(s=>s.kind==="market"&&s.town===0);doc.getElementById("map-place").value=String(place.id);doc.getElementById("map-place").onchange();assert.ok(doc.getElementById("gps-feedback").textContent.includes(place.label));assert.equal(doc.getElementById("map-go").disabled,false);doc.getElementById("map-cancel").onclick();
doc.getElementById("map-fuel").onclick();assert.ok(doc.getElementById("gps-feedback").textContent.includes("Stacja paliw"));assert.equal(doc.getElementById("map-go").disabled,false);
doc.getElementById("map-cancel").onclick();
doc.getElementById("map-local").onclick();assert.equal(doc.getElementById("map-plus").disabled,true);
doc.getElementById("map-minus").onclick();assert.equal(doc.getElementById("map-plus").disabled,false);
documentHandlers.keydown(key("Escape"));assert.equal(doc.getElementById("overview").hidden,true);
documentHandlers.keydown(key("KeyM"));assert.equal(doc.getElementById("overview").hidden,false);
doc.getElementById("map-close").onclick();assert.equal(doc.getElementById("overview").hidden,true);
// Hold gas and handbrake as independent contacts; release only the handbrake.
const hb=controls.find(b=>b.dataset.key==="handbrake");
pointer(gas,"pointerdown",3);pointer(hb,"pointerdown",4);
for(let t=1250;t<=1450;t+=50)nextFrame(t);
assert.equal(String(doc.getElementById("speed").textContent),"0");
pointer(hb,"pointerup",4);
for(let t=1500;t<=1850;t+=50)nextFrame(t);
assert.ok(Number(doc.getElementById("speed").textContent)>0);
documentHandlers.keydown(key("Space"));for(let t=1900;t<=2150;t+=50)nextFrame(t);
assert.equal(String(doc.getElementById("speed").textContent),"0");documentHandlers.keyup(key("Space"));pointer(gas,"pointerup",3);
assert.ok(doc.getElementById("fuel").textContent.includes("50"));assert.ok(/^\d{2}:\d{2}$/.test(doc.getElementById("clock").textContent));
messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-save-now",mode:"journey"}});
assert.equal(posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot.bank,200+startQuizBank);
// Exercise the real night renderer with reusable textures; actor sampling needs a finite world clock.
const oldDaylight=E.daylight,oldTrams=E.tramsNear,oldWalkers=E.walkersNear;let actorClockChecks=0;
E.weatherAt=()=>realWeatherAt(new Date(2026,11,6,17,15));
E.daylight=()=>({...oldDaylight(new Date(2026,0,1,0,0)),level:0,night:true});
E.tramsNear=(p,...a)=>{assert.ok(Number.isFinite(p.worldT??p.t));actorClockChecks++;return oldTrams(p,...a);};
E.walkersNear=(p,...a)=>{assert.ok(Number.isFinite(p.worldT??p.t));actorClockChecks++;return oldWalkers(p,...a);};
nextFrame(2700);const textureCount=win.testLightTextures.length,images=canvasStats.images;
nextFrame(2717);nextFrame(2734);
assert.ok(textureCount>=2&&canvasStats.images>images,"night draws cached soft sprites");assert.equal(win.testLightTextures.length,textureCount,"no new light textures each frame");assert.equal(new Set(win.testLightTextures.map(t=>t.kind)).size,textureCount,"one cached image per light kind");
const beam=win.testLightTextures.find(t=>t.kind==='beam')?.image;assert.ok(beam&&beam.width===160&&beam.height===96);
for(const [x,y] of [[0,48],[159,48],[80,0],[80,95]])assert.equal(beam.data[(y*beam.width+x)*4+3],0);
assert.ok(beam.data[(48*beam.width+24)*4+3]>beam.data[(48*beam.width+130)*4+3]);
 const sample=(t,l)=>beam.data[(Math.round((l+1)*.5*(beam.height-1))*beam.width+Math.round(t*(beam.width-1)))*4+3];
 assert.ok(sample(.4,.2)>sample(.4,-.2));assert.equal(sample(.4,-.7),0);assert.equal(sample(.4,.98),0);
assert.ok(actorClockChecks>=6);assert.equal(doc.getElementById("map-state").hidden,true);assert.ok(doc.getElementById("fps").textContent.includes("FPS"));
assert.ok(doc.getElementById("weather-mode").textContent.includes("deszcz"));
E.weatherAt=realWeatherAt;E.daylight=oldDaylight;E.tramsNear=oldTrams;E.walkersNear=oldWalkers;
// The actual browser frame invokes the camera filter and the stable furniture cache.
const cameraFollow=E.cameraFollow,roadsideNear=E.roadsideNear;let cameraFrames=0,roadsideCalls=0;
E.cameraFollow=(prev,target,dt,mobile)=>{cameraFrames++;return cameraFollow(prev,target,dt,mobile);};
E.roadsideNear=(...a)=>{roadsideCalls++;return roadsideNear(...a);};
for(let t=2750;t<=2910;t+=16)nextFrame(t);
assert.ok(cameraFrames>=10);assert.ok(roadsideCalls<=2,"stationary furniture stays cached across frames");
E.cameraFollow=cameraFollow;E.roadsideNear=roadsideNear;
assert.equal(doc.getElementById("map-state").hidden,true);
// Force the same physical STOP and signal to be viewed from front, side and rear.
// Test the actual draw branch, not only the orientation helper.
{
 const originals=E.signsNear,project=E.signBoardView,originalMirror=E.sideMirror;
  // This fixture forces only the main camera bearing; mirror bearings stay independent.
  E.sideMirror=(...args)=>({...originalMirror(...args),sees:()=>false});
 let mode="front",faces=0,lights=0;
 E.signsNear=(x,y,d)=>{
  const r=E.locate(x,y,0,100)?.r||E.roads[0],p=E.roadsNear(x,y,15)[0]||r;
  const n=E.nodes.find(n=>n.type==="light")||p.B;
  return [{x,y,code:"B-20",r:p,dir:1,heading:p.a},{x:x+15,y:y+15,code:"S-1",r:p,dir:1,heading:p.a,value:n.id}];
 };
 E.signBoardView=(s,camera,yaw,oblique)=>{faces++;return {...project(s,camera,yaw,oblique),face:mode,ux:mode==="edge"?.055:1,uy:0};};
 const light=E.light;E.light=(...args)=>{lights++;return light(...args);};
 for(const view of ["front","edge","back"]){
  mode=view;canvasStats.labels.length=0;lights=0;const before=faces;
  nextFrame(view==="front"?2930:view==="edge"?2950:2970);
  assert.ok(faces>=before+2);assert.equal(canvasStats.labels.includes("STOP"),view==="front");assert.equal(lights,view==="front"?1:0);
 }
 E.signsNear=originals;E.signBoardView=project;E.light=light;E.sideMirror=originalMirror;
}
console.log("PASS: actual Canvas draw uses STOP artwork and signal lenses only on front; reverse and side never draw front graphics.");
console.log("PASS: soft light texture reuse, real time for visual actors, FPS display, frame camera and cached scenery, account handshake, save and one-time share bonus.");

// Exercise each native selection handler and the actual canvas frame for every vehicle.
{
 const select=doc.getElementById("vehicle"),category=doc.getElementById("category"),cats=[...new Set(E.R.vehicles.map(v=>v.cat))];assert.equal(category.children.length,cats.length);
 for(const [i,v] of E.R.vehicles.entries()){
  if(v.price)continue;
  category.value=v.cat;category.onchange();assert.equal(select.children.length,E.R.vehicles.filter(q=>q.cat===v.cat&&!q.price).length);assert.ok(select.children.some(o=>o.value===String(i)&&o.textContent.includes(v.icon)));select.value=String(i);select.onchange();
  const s=posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot;
  assert.equal(s.vehicle,i);assert.equal(s.game.index,i);assert.equal(select.value,String(i));assert.ok(doc.getElementById("vehicle-info").textContent.includes(v.label));
  // Reserve the fixed 3000–3600 ms test interval regardless of fleet size.
  const before=canvasStats.fills;nextFrame(3000+600*i/Math.max(1,E.R.vehicles.length-1));assert.ok(canvasStats.fills>before);assert.equal(doc.getElementById("map-state").hidden,true);
 }
}
console.log("PASS: all category selections, persisted indices, legal limits and category-specific Canvas drawing.");

// Mission engine pilot: actual condition, distance, category, failure, one-time credit.
{
 assert.equal(E.missions.length,100);
 for(const [i,spec] of E.missions.entries()){assert.equal(spec.id,i+1);if(i<5)assert.equal(spec.km,i+1);else assert.ok(spec.stages.length>=2);}
 for(const [i,v] of E.R.vehicles.entries()){
  const g=E.fresh(i);assert.ok(E.startMission(g,1));g.mission.phase="quiz";
  const q=E.missionQuestion(g);assert.equal(q.category,v.cat);assert.equal(q.options.length,3);
  assert.ok(E.answerMission(g,q.correct));assert.equal(g.bank,1);assert.ok(!E.answerMission(g,q.correct));assert.ok(!E.startMission(g,1));
 }
 const g=E.fresh(B);assert.ok(E.startMission(g,1));const route=E.missionPlan(g);assert.ok(route&&route.meters>=1000&&E.missionRouteCovers(route,"urban"));const cur=E.locate(g.x,g.y,g.a);g.v=2;g.dist=1000;E.missionObserve(g,cur,cur);assert.equal(g.mission.phase,"drive","distance alone is not arrival");
 const dest=g.mission.target,road=E.roads[dest.road],last=route.legs.at(-1),p=E.lane(road,last.dir,last.dir===1?dest.u:road.len-dest.u);g.x=p.x;g.y=p.y;g.a=E.direct(road,last.dir).a;const goal={r:road,u:dest.u,dir:last.dir};g.dist=route.meters;E.missionObserve(g,goal,goal);assert.equal(g.mission.phase,"quiz");assert.ok(!E.answerMission(g,(E.missionQuestion(g).correct+1)%3));assert.equal(g.bank,-1);assert.equal(g.mission.phase,"complete");assert.ok(!g.done&&g.missionCompleted.B.includes(1));
 for(const spec of E.missions.filter(s=>!s.stages)){const a=E.fresh(B);a.missionCompleted={B:E.missions.filter(q=>q.id<spec.id).map(q=>q.id)};assert.ok(E.startMission(a,spec.id));const r=E.missionPlan(a);assert.ok(r&&E.missionRouteCovers(r,spec.kind),"route missing situation "+spec.id);assert.ok(r.legs.every(l=>E.gpsAllowed(E.roads[l.road],l.dir,B)));const copy=E.fresh(B);copy.dist=a.dist;E.restoreMissionState(copy,JSON.parse(JSON.stringify(a)));assert.equal(copy.mission.target.road,a.mission.target.road);assert.ok(E.startMission(copy,spec.id));assert.equal(copy.mission.start,a.mission.start);}
 const saved=E.fresh(B);assert.ok(E.startMission(saved,1));saved.mission.phase="quiz";assert.ok(E.answerMission(saved,E.missionQuestion(saved).correct));const restored=E.fresh(B,false,"city",saved.bank);E.restoreMissionState(restored,JSON.parse(JSON.stringify(saved)));assert.equal(E.nextMission(restored).id,2);assert.ok(!E.startMission(restored,1));assert.ok(E.startMission(restored,2));
 let prevented=0;documentHandlers.selectstart({target:{tagName:"BUTTON"},preventDefault(){prevented++;}});documentHandlers.contextmenu({target:{tagName:"BUTTON"},preventDefault(){prevented++;}});assert.equal(prevented,2);
 assert.ok(html.includes('id="missions-toggle"')&&html.includes('id="mission-select"'));
}
console.log("PASS: mission pilot, category question, distance, route condition and one-time training award.");

{
 const category=doc.getElementById("category");category.value="B";category.onchange();
 doc.getElementById("settings-toggle").onclick();assert.equal(doc.getElementById("settings-panel").hidden,false);doc.getElementById("settings-close").onclick();assert.equal(doc.getElementById("settings-panel").hidden,true);
 doc.getElementById("missions-toggle").onclick();const list=doc.getElementById("mission-select");assert.equal(list.children.length,1);assert.equal(list.children[0].value,"1");
 doc.getElementById("mission-start").onclick();assert.equal(doc.getElementById("mission-panel").hidden,true);assert.equal(doc.getElementById("gps-hud").hidden,false);assert.ok(doc.getElementById("gps-distance").textContent.includes("Do celu"));assert.ok(doc.getElementById("gps-arrow").innerHTML.includes("<svg"));assert.ok(posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot.game.mission.target);
}
console.log("PASS: share outside driving controls, single available mission, live GPS start.");

{
 const category=doc.getElementById("category");category.value="B";category.onchange();
 const samples=[],original=E.step;E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,...rest);};
 pointer(gas,"pointerdown",201);pointer(right,"pointerdown",202);nextFrame(3730);nextFrame(3770);
 assert.ok(samples.some(k=>k.gas&&k.right),"simultaneous pedals and steering");
 documentHandlers.pointerup({pointerId:201});samples.length=0;nextFrame(3810);
 assert.ok(samples.length>0&&samples.every(k=>!k.gas),"release outside gas button");
 documentHandlers.pointercancel({pointerId:202});samples.length=0;nextFrame(3850);
 assert.ok(samples.length>0&&samples.every(k=>!k.right),"cancel steering outside button");
 pointer(gas,"pointerdown",203);doc.getElementById("map-toggle").onclick();pointer(gas,"pointerdown",204);
 doc.getElementById("map-close").onclick();samples.length=0;nextFrame(3890);assert.equal(samples.length,0,"map blocks hidden driving input");
 pointer(gas,"pointerdown",203);pointer(right,"pointerdown",205);pointer(right,"pointerup",205);pointer(right,"lostpointercapture",205);
 nextFrame(3930);nextFrame(3970);assert.ok(samples.some(k=>k.gas&&k.right),"normal capture release preserves short tap");assert.ok(samples.some(k=>k.gas&&!k.right),"short tap expires");
 pointer(gas,"pointerup",203);E.step=original;
}
console.log("PASS: document-level contact release, cancellation, map input isolation and short tap after normal capture loss.");

// Reported iPhone case: travel straight on Droga Regionalna 1 from the default spawn.
// All tested positions were valid lane positions, including actual spawn x=14002.25.
{
 for(const x of [14001,14001.75,14002.25,14002.8,14003.2,14003.8,14004.2,14004.4,13997.75]){
  const g=E.fresh(B);g.x=x;g.v=8;
  for(let i=0;i<3000&&g.dist<550&&!g.done;i++)E.step(g,{gas:true},.025,false);
  assert.ok(g.dist>=550,"straight regression must cross three junctions");
  assert.ok(!g.events.some(z=>z.msg?.includes("kierunkowskazu")),"false signal fault on straight path x="+x);
 }
 // Navigation clearance is measured in Chromium at four sizes in test-driving-driver-feedback.mjs.
 assert.ok(html.includes(".gps-arrow{width:28px;height:28px;flex-basis:28px}"));
}
console.log("PASS: reproduced straight-drive complaint at the real spawn and adjacent lane offsets; compact mobile GPS.");

{
 const category=doc.getElementById("category");category.value="B";category.onchange();
 const samples=[],original=E.step;E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,...rest);};
 const brake=controls.find(b=>b.dataset.key==="brake");
 documentHandlers.keydown(key("KeyW"));documentHandlers.keydown(key("KeyA"));
 nextFrame(4010);assert.ok(samples.some(k=>k.gas&&k.left));documentHandlers.keyup(key("KeyA"));
 samples.length=0;pointer(brake,"pointerdown",311);pointer(brake,"pointerup",311);pointer(brake,"lostpointercapture",311);
 nextFrame(4050);nextFrame(4090);
 assert.equal(samples.filter(k=>k.brake).length,1,"short service brake reaches exactly one step");assert.ok(samples.every(k=>k.gas),"brake must not release accelerator");
 samples.length=0;documentHandlers.keydown(key("KeyB"));documentHandlers.keyup(key("KeyB"));nextFrame(4130);nextFrame(4170);
 assert.equal(samples.filter(k=>k.brake).length,1,"short keyboard service brake reaches one step");
 samples.length=0;pointer(hb,"pointerdown",312);pointer(hb,"pointerup",312);nextFrame(4210);nextFrame(4250);
 assert.equal(samples.filter(k=>k.handbrake).length,1,"short hard brake reaches one step");
 samples.length=0;pointer(brake,"pointerdown",313);documentHandlers.pointercancel({pointerId:313});nextFrame(4290);
 assert.ok(samples.length&&samples.every(k=>!k.brake),"cancelled brake must not be queued");
 samples.length=0;let prevented=false;documentHandlers.keydown({...key("KeyB"),ctrlKey:true,preventDefault(){prevented=true;}});nextFrame(4330);
 assert.ok(!prevented&&samples.every(k=>!k.brake),"browser shortcuts remain available");
 documentHandlers.keyup(key("KeyW"));E.step=original;
 const g=E.fresh(B);g.v=50/3.6;g.gasManual=true;g.gasReady=true;g.gasLimit=50;g.gasHeld=true;
 const v=g.v;E.step(g,{gas:true,brake:true},.025,false);assert.ok(g.v<v&&!g.gasManual&&!g.gasReady);
}
console.log("PASS: WASD, independent normal/hard brake taps, cancelled brake, browser shortcuts and limiter reactivation.");

// Quick accelerator/reverse contact between two animation frames must not vanish.
{
 const category=doc.getElementById("category");category.value="B";category.onchange();
 const samples=[],original=E.step;E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,...rest);};
 const rev=controls.find(b=>b.dataset.key==="reverse");
 pointer(gas,"pointerdown",401);pointer(gas,"pointerup",401);pointer(gas,"lostpointercapture",401);nextFrame(4370);nextFrame(4410);
 assert.equal(samples.filter(k=>k.gas).length,1,"quick accelerator tap reaches physics once");
 samples.length=0;documentHandlers.keydown(key("KeyS"));documentHandlers.keyup(key("KeyS"));nextFrame(4450);nextFrame(4490);
 assert.equal(samples.filter(k=>k.reverse).length,1,"quick keyboard reverse reaches physics once");
 samples.length=0;pointer(rev,"pointerdown",402);documentHandlers.pointercancel({pointerId:402});nextFrame(4530);
 assert.ok(samples.length&&samples.every(k=>!k.reverse),"cancelled reverse never reaches physics");
 samples.length=0;pointer(gas,"pointerdown",403);pointer(gas,"pointerup",403);pointer(rev,"pointerdown",404);nextFrame(4570);nextFrame(4610);
 assert.ok(samples.length&&samples.every(k=>k.reverse&&!k.gas),"current held reverse supersedes queued accelerator");pointer(rev,"pointerup",404);
 samples.length=0;pointer(gas,"pointerdown",405);pointer(gas,"pointerup",405);doc.getElementById("map-toggle").onclick();doc.getElementById("map-close").onclick();nextFrame(4650);assert.equal(samples.length,0,"map clears queued accelerator");
 E.step=original;
}
console.log("PASS: rapid accelerator/reverse taps, cancellation, direction precedence and modal isolation.");

// Drive through actual authored bends in both directions, without position correction.
// Assistance must yield immediately to manual input, and not choose a junction exit.
{
 const fixtures=[];
 for(const dir of [1,-1])for(const sign of [1,-1]){
  const bends=E.roads.filter(r=>r.feature.regional==="county"&&r.len>100&&!r.oneway).filter(r=>{
   const q=E.direct(r,dir),b=E.bendContinuation(q),turn=b?E.ang(b.a-q.a)*sign:0;
   return b&&b.r.len>100&&turn>.11&&turn<.32;
  });
  assert.ok(bends.length>=2);fixtures.push(...bends.slice(0,2).map(r=>[r.id,dir]));
 }
 for(const [id,dir] of fixtures){
  const r=E.roads[id],q=E.direct(r,dir),b=E.bendContinuation(q);assert.ok(b,"bend fixture");
  const g=E.fresh(B);Object.assign(g,E.lane(r,dir,r.len-20));g.a=q.a;g.v=5;let assisted=false;
  for(let i=0;i<230;i++){
   const x=g.x,y=g.y;E.step(g,{gas:true},.025,false);assisted||=!!g.bendAssist;
   assert.ok(Math.hypot(g.x-x,g.y-y)<=Math.abs(g.v)*.025+1e-6,"no teleportation");
  }
  const loc=E.locate(g.x,g.y,g.a);assert.ok(assisted);assert.equal(loc?.r.id,b.r.id);assert.ok(Math.abs(E.ang(g.a-b.a))<.12);assert.ok(!g.events.some(z=>z.msg.includes("Zjazd z jezdni")||z.msg.includes("kierunkowskazu")));
 }
 const r=E.roads[fixtures[0][0]],g=E.fresh(B);Object.assign(g,E.lane(r,1,r.len-6));g.a=r.a;g.v=5;
 for(let i=0;i<15&&!g.bendAssist;i++)E.step(g,{gas:true},.025,false);
 assert.ok(g.bendAssist);const a=g.a;E.step(g,{gas:true,right:true},.025,false);assert.equal(g.bendAssist,null);assert.ok(E.ang(g.a-a)>0);assert.ok(g.bendManualUntil>g.t);
 const j=E.roads[234],cross=E.fresh(B);Object.assign(cross,E.lane(j,-1,j.len-10));cross.a=E.direct(j,-1).a;cross.v=5;
 for(let i=0;i<120;i++){E.step(cross,{gas:true},.025,false);assert.ok(!cross.bendAssist);}
 assert.ok(Math.abs(E.ang(cross.a-E.direct(j,-1).a))<1e-9);
}
console.log("PASS: continuous bend assist, no position teleport, manual override and no branch selection at a junction.");

// Simultaneous opposite controls from keyboard and touch must resolve to
// the newest held command, not an unintended neutral/brake state.
// The older contact remains held and is restored when the newer is released.
{
 const category=doc.getElementById("category");category.value="B";category.onchange();
 const samples=[],original=E.step;E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,...rest);};
 const rev=controls.find(b=>b.dataset.key==="reverse"),brake=controls.find(b=>b.dataset.key==="brake");
 documentHandlers.keydown(key("KeyW"));pointer(left,"pointerdown",501);nextFrame(4690);
 assert.ok(samples.length&&samples.every(k=>k.gas&&k.left&&!k.reverse&&!k.right),"independent gas and steering");
 samples.length=0;pointer(right,"pointerdown",502);nextFrame(4730);
 assert.ok(samples.length&&samples.every(k=>k.gas&&k.right&&!k.left),"newest steering direction wins");
 samples.length=0;pointer(right,"pointerup",502);nextFrame(4770);
 assert.ok(samples.length&&samples.every(k=>k.gas&&k.left&&!k.right),"release restores older steering contact");
 samples.length=0;pointer(rev,"pointerdown",503);nextFrame(4810);
 assert.ok(samples.length&&samples.every(k=>k.reverse&&!k.gas&&k.left),"newest drive direction wins");
 samples.length=0;pointer(brake,"pointerdown",504);pointer(brake,"pointerup",504);nextFrame(4850);
 assert.ok(samples.some(k=>k.brake&&k.reverse&&!k.gas&&k.left),"brake remains independent of axis arbitration");
 samples.length=0;documentHandlers.pointercancel({pointerId:503});nextFrame(4890);
 assert.ok(samples.length&&samples.every(k=>k.gas&&!k.reverse&&k.left),"cancel restores still-held accelerator");
 samples.length=0;documentHandlers.keydown(key("ArrowRight"));nextFrame(4930);
 assert.ok(samples.length&&samples.every(k=>k.gas&&k.right&&!k.left),"keyboard supersedes previous touch direction");
 samples.length=0;documentHandlers.keyup(key("ArrowRight"));nextFrame(4970);
 assert.ok(samples.length&&samples.every(k=>k.gas&&k.left&&!k.right),"release keyboard restores touch steering");
 documentHandlers.keyup(key("KeyW"));pointer(left,"pointerup",501);samples.length=0;nextFrame(5010);
 assert.ok(samples.length&&samples.every(k=>!k.gas&&!k.reverse&&!k.left&&!k.right),"all releases leave no stuck control");
 E.step=original;
}
console.log("PASS: mixed keyboard/touch axis precedence, restoration on release/cancel and independent braking.");

// Regression: a newer opposite tap entirely between frames must be seen
// even while the original direction stays held. Restore the held input
// on the next step; do not replay a long-held input after release.
{
 const samples=[],original=E.step;E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,...rest);};
 documentHandlers.keydown(key("KeyW"));pointer(left,"pointerdown",601);nextFrame(5050);
 samples.length=0;pointer(right,"pointerdown",602);pointer(right,"pointerup",602);nextFrame(5090);nextFrame(5130);
 assert.ok(samples[0]?.right&&!samples[0].left&&samples[0].gas,"newer opposite short steering tap must reach first step");
 assert.ok(samples.slice(1).length&&samples.slice(1).every(k=>k.left&&!k.right&&k.gas),"restore older held steer after one step");
 samples.length=0;documentHandlers.keydown(key("KeyS"));documentHandlers.keyup(key("KeyS"));nextFrame(5170);nextFrame(5210);
 assert.ok(samples[0]?.reverse&&!samples[0].gas&&samples[0].left,"newer opposite short drive tap must reach first step");
 assert.ok(samples.slice(1).length&&samples.slice(1).every(k=>k.gas&&!k.reverse&&k.left),"restore older held accelerator after one step");
 samples.length=0;pointer(right,"pointerdown",603);nextFrame(5250);pointer(right,"pointerup",603);samples.length=0;nextFrame(5290);
 assert.ok(samples.length&&samples.every(k=>k.left&&!k.right),"already-sampled held turn must not replay on release");
 documentHandlers.keyup(key("KeyW"));pointer(left,"pointerup",601);E.step=original;
}
console.log("PASS: sub-frame opposite-axis tap and immediate restoration of a held input.");

 // Releasing gas during manual overspeed must re-arm the limiter immediately,
 // even if speed is still above the sign and gas is pressed again.
 {
  const q=E.fresh(B),r=E.roads.find(r=>r.len>1000&&!r.oneway&&E.R.speedLimit(r.tag,E.vehicle(B))===90&&!r.feature.closed&&!r.station&&!r.feature.parking);
  Object.assign(q,E.lane(r,1,100));q.a=r.a;q.v=28;q.gasManual=true;q.gasReady=true;q.gasHeld=true;q.gasLimit=90;
  E.step(q,{},.025,false);assert.ok(!q.gasManual&&!q.gasReady&&q.v>25,"release immediately rearms limiter while above cap");
  const speed=q.v;E.step(q,{gas:true},.025,false);assert.ok(!q.gasManual&&q.v<speed,"repress decelerates toward cap, not another override");
  for(let i=0;i<180;i++)E.step(q,{gas:true},.025,false);
  assert.ok(Math.abs(q.v-25)<1e-7&&q.gasReady&&!q.gasManual,"held gas settles at limit");
  E.step(q,{},.025,false);E.step(q,{gas:true},.025,false);assert.ok(q.gasManual,"deliberate new override at cap remains possible");
 }
 {
  const category=doc.getElementById("category");category.value="B";category.onchange();
  const original=E.step;let state;const samples=[];
  E.step=(g,k,dt,...rest)=>{state=g;samples.push({manual:g.gasManual,ready:g.gasReady,repress:g.gasRepress,gas:k.gas});};
  pointer(gas,"pointerdown",701);nextFrame(5330);
  state.gasManual=true;state.gasReady=true;state.gasHeld=true;
  documentHandlers.keydown(key("KeyW"));pointer(gas,"pointerup",701);
  assert.ok(state.gasManual,"another accelerator contact is still held");
  documentHandlers.keyup(key("KeyW"));assert.ok(!state.gasManual&&!state.gasReady,"last gas release rearms before physics");
  pointer(gas,"pointerdown",702);samples.length=0;nextFrame(5370);
  assert.ok(samples.length&&samples.every(k=>k.gas&&!k.manual&&!k.ready&&!k.repress),"sub-frame release/repress does not reopen manual override");
  pointer(gas,"pointerup",702);E.step=original;
 }
 console.log("PASS: release of manual overspeed re-arms limiter in physics and between frames, including multiple gas contacts.");

// Modal keyboard controls and stale physics debt after a slow frame.
{
 const category=doc.getElementById("category");category.value="B";category.onchange();
 const original=E.step,originalAdvance=E.advanceWorld,samples=[],idle=[];
 E.step=(g,k,dt,...rest)=>{samples.push({...k,dt});return original(g,k,dt,...rest);};
 E.advanceWorld=(g,dt)=>{idle.push(dt);return originalAdvance(g,dt);};
 pointer(gas,"pointerdown",801);nextFrame(5870);
 assert.equal(samples.length,8,"slow frame leaves bounded simulation debt");
 doc.getElementById("settings-toggle").onclick();
 let swallowed=0;const modalKey=code=>({...key(code),target:{tagName:"BUTTON"},preventDefault(){swallowed++;}});
 documentHandlers.keydown(modalKey("Space"));
 assert.equal(swallowed,0,"modal Space must retain native button activation");
 documentHandlers.keydown(modalKey("KeyM"));
 assert.equal(doc.getElementById("overview").hidden,true,"M must not open a map over settings");
 idle.length=0;nextFrame(5920);
 assert.equal(idle.length,1,"pause discards stale driving debt instead of replaying it into the idle world");
 doc.getElementById("settings-close").onclick();pointer(gas,"pointerdown",802);
 samples.length=0;nextFrame(5945);assert.equal(samples.length,1,"resume only advances the current frame");
 assert.ok(samples[0].gas&&!samples[0].handbrake,"modal Space must not leak into driving");
 pointer(gas,"pointerup",802);
 doc.getElementById("map-toggle").onclick();swallowed=0;
 documentHandlers.keydown(modalKey("Space"));assert.equal(swallowed,0,"map buttons keep native Space activation");
 documentHandlers.keydown(modalKey("Escape"));assert.equal(doc.getElementById("overview").hidden,true);
 E.step=original;E.advanceWorld=originalAdvance;
}
console.log("PASS: modal keyboard activation, no stacked map, discarded stale debt and clean driving resume.");

 // Toolbar is outside the map/mission/settings overlays. Test actual click handlers,
 // not only keyboard M; direct taps must never stack a second blocking panel.
 {
  const category=doc.getElementById("category");category.value="B";category.onchange();
  const map=doc.getElementById("overview"),mission=doc.getElementById("mission-panel"),settings=doc.getElementById("settings-panel");
  const click=id=>doc.getElementById(id).onclick();
  click("map-toggle");assert.equal(map.hidden,false);
  click("missions-toggle");assert.equal(mission.hidden,true,"mission tap must not stack over open map");
  click("settings-toggle");assert.equal(settings.hidden,true,"settings tap must not stack over open map");
  documentHandlers.keydown(key("Escape"));assert.equal(map.hidden,true);
  click("missions-toggle");assert.equal(mission.hidden,false);
  click("settings-toggle");click("map-toggle");assert.ok(settings.hidden&&map.hidden,"mission is exclusive");
  documentHandlers.keydown(key("Escape"));assert.equal(mission.hidden,true,"Escape closes mission menu");
  click("settings-toggle");assert.equal(settings.hidden,false);
  click("missions-toggle");click("map-toggle");assert.ok(mission.hidden&&map.hidden,"settings is exclusive");
  documentHandlers.keydown(key("Escape"));assert.equal(settings.hidden,true,"Escape closes settings");
  const original=E.step,samples=[];E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,...rest);};
  pointer(gas,"pointerdown",901);pointer(right,"pointerdown",902);nextFrame(5985);
  assert.ok(samples.length&&samples.every(k=>k.gas&&k.right),"one close restores driving without hidden blocker");
  pointer(gas,"pointerup",901);pointer(right,"pointerup",902);E.step=original;
 }
 console.log("PASS: exclusive toolbar dialogs, Escape closes the active menu, independent gas and steering resume.");

 // A short control tap while stopped must not survive into a later drive.
 {
  const category=doc.getElementById("category");category.value="B";category.onchange();
  const original=E.step,samples=[];E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,...rest);};
  const brake=controls.find(b=>b.dataset.key==="brake");
  pointer(left,"pointerdown",1001);pointer(left,"pointerup",1001);
  pointer(brake,"pointerdown",1002);pointer(brake,"pointerup",1002);
  nextFrame(6035);nextFrame(6085);
  assert.equal(samples.length,0,"parked controls do not start driving");
  pointer(gas,"pointerdown",1003);nextFrame(6125);
  assert.ok(samples.length&&samples.every(k=>k.gas&&!k.left&&!k.right&&!k.brake),"old parked taps must not steer or brake on departure");
  pointer(gas,"pointerup",1003);
  category.onchange();samples.length=0;
  pointer(right,"pointerdown",1004);nextFrame(6175);nextFrame(6225);
  pointer(gas,"pointerdown",1005);nextFrame(6265);
  assert.ok(samples.length&&samples.every(k=>k.gas&&k.right),"held steering before departure still works");
  pointer(gas,"pointerup",1005);pointer(right,"pointerup",1004);
  category.onchange();samples.length=0;
  pointer(left,"pointerdown",1006);pointer(left,"pointerup",1006);pointer(gas,"pointerdown",1007);nextFrame(6305);
  assert.ok(samples[0]?.gas&&samples[0]?.left,"same-frame steering tap with gas is preserved");
  pointer(gas,"pointerup",1007);E.step=original;
 }
 console.log("PASS: idle input taps expire, held steering and same-frame departure remain responsive.");

// Regression: widened streets, complete manual 90-degree turns on both lanes,
// and an overtaker may not cross a junction before completing its merge.
{
 for(const r of E.roads)assert.ok(Math.abs(r.width-(r.feature.width||9)*(r.feature.siteAisle?1:1.2))<1e-8,"20% carriageway width, fixed parking aisles");
 for(const sign of [1,-1]){
  let pair;
  outer:for(const r of E.roads){if(r.oneway||r.width<8||r.len<80||!r.urban)continue;for(const dir of [1,-1]){const q=E.direct(r,dir);if(!q.to.type||q.to.edges.length!==4||q.to.type==="roundabout")continue;for(const out of q.to.edges){if(out===r||out.oneway||out.len<80||out.width<8)continue;const next=E.direct(out,out.A===q.to?1:-1);if(Math.abs(E.ang(next.a-q.a)-sign*Math.PI/2)<.001){pair={r,dir,next};break outer;}}}}
  assert.ok(pair,"orthogonal junction exists");
  const {r,dir,next}=pair,g=E.fresh(B);Object.assign(g,E.lane(r,dir,r.len-(sign===1?5.5:1)));g.a=E.direct(r,dir).a;g.v=4.2;E.signal(g,sign);
  for(let i=0;i<120;i++){const remain=Math.abs(E.ang(next.a-g.a)),before={x:g.x,y:g.y};E.step(g,{gas:g.v<4.2,[sign===1?"right":"left"]:remain>.06},.025,false);
   assert.ok(Math.hypot(g.x-before.x,g.y-before.y)<.14,"no teleport");
   assert.ok(E.locate(g.x,g.y,g.a),"stay on carriageway");
   if(remain<.06&&Math.abs(g.steering)<.08)break;
  }
  const loc=E.locate(g.x,g.y,g.a);assert.equal(loc.r.id,next.r.id);assert.equal(loc.dir,next.dir);assert.ok(loc.side*next.dir>.8&&loc.side*next.dir<next.r.width/2-1,"exit on right-hand lane");assert.ok(Math.abs(E.ang(next.a-g.a))<.08);
 }
 const r=E.roads.find(r=>!r.oneway&&!r.feature.school&&!r.feature.parking&&!r.station&&!r.feature.roundabout&&r.len>120&&r.B.type&&r.B.type!=="roundabout");
 assert.ok(r);
 const g=E.fresh(B),d=r.len-9;Object.assign(g,E.lane(r,1,r.len-50));g.a=r.a;g.worldT=.1;g.emergencyNext=1e9;
 const n={id:"junction-pass",kind:"car",road:r.id,dir:1,d,v:8,wait:0,lateral:-r.width*.25,pass:{id:"blocker",age:1},signal:-1};
 const block={id:"blocker",kind:"car",road:r.id,dir:1,d,v:0,wait:0,lateral:r.width*.25,crashed:true};g.traffic=[n,block];
 E.advanceWorld(g,.05);
 assert.equal(n.road,r.id);assert.ok(n.pass?.returning,"return before junction");assert.ok(n.d<=d+1e-9&&n.v===0,"no wrong-lane entry or backward teleport");
}
console.log("PASS: 20% road widths, manual left/right 90-degree turns, and no opposing-lane overtaker entry into junction.");

// A bus released after a stop line (6 m before node) must still use the curve,
// including when the nominal 7.5 m entry is already behind its front axle.
{
 const r=inRoad.r,dir=inRoad.dir,out=rightExit;
 const g=E.fresh(B);Object.assign(g,E.lane(r,dir,r.len-65));g.a=inRoad.a;g.worldT=.01;g.emergencyNext=1e9;
 const n={id:"late-bus",kind:"bus",road:r.id,dir,d:r.len-5.5,v:1,wait:3,nextRoad:out.r.id,color:"#789"};
 g.traffic=[n];
 const p=E.npcPoint(n),curve=E.turnConnector(r,dir,out,n);
 assert.ok(curve&&Math.abs(curve.start-n.d)<1e-8,"late turn starts at current position");
 const first=E.turnPoint(curve,0);assert.ok(Math.hypot(first.x-p.x,first.y-p.y)<1e-8);
 assert.ok(Math.abs(E.ang(first.a-inRoad.a))<1e-8);
 // Test actual traffic stepping, not merely the sampled curve.
 let used=false,last=p,maxJump=0;
 for(let i=0;i<500;i++){E.advanceWorld(g,.025);const now=E.npcPoint(n);maxJump=Math.max(maxJump,Math.hypot(now.x-last.x,now.y-last.y));last=now;if(n.turn)used=true;if(n.road===out.r.id)break;}
 assert.ok(used,"bus after stop must not bypass curve");
 assert.equal(n.road,out.r.id);
 assert.ok(maxJump<.30,"no lane jump after bus restarts");
}
console.log("PASS: bus late curve entry after stop, continuous actual traffic movement.");

// User report: road 502 km 14.4, Owidz, perpendicular and opposing queues.
{
 const node=E.nodes.find(n=>n.type==="yield"&&Math.abs(n.x-14000)<.01&&Math.abs(n.y-22400)<.01);
 assert.ok(node,"reported junction");
 const qs=node.edges.filter(r=>!r.feature.parking&&r.name!=="Wyjazd · Centrum · Owidz").map(r=>E.direct(r,r.B===node?1:-1));
 assert.equal(qs.length,4);
 const cases=[[6,6,6,6],[3.6,3.6,6,6],[3.6,6,3.6,6],[6,6,3,6],[8,8,8,8]];
 for(const distances of cases){
  const g=E.fresh(B),q=qs[1];Object.assign(g,E.lane(q.r,q.dir,q.r.len-30));g.a=q.a;g.worldT=.1;g.emergencyNext=1e9;
  g.traffic=qs.map((q,i)=>({id:"502-"+i,kind:"car",road:q.r.id,dir:q.dir,d:q.r.len-distances[i],v:0,wait:1,nextRoad:E.straightExit(q.r,q.dir).r.id}));
  const original=new Map(g.traffic.map(n=>[n.id,n.road])),passed=new Set();
  for(let i=0;i<800&&passed.size<4;i++){
   E.advanceWorld(g,.05);g.traffic=g.traffic.filter(n=>original.has(n.id));
   for(const n of g.traffic){assert.ok(!n.crashed,"no collision in reported gridlock");if(n.road!==original.get(n.id))passed.add(n.id);}
  }
  assert.equal(passed.size,4,"four cars must clear while player remains parked");
  assert.equal(g.v,0);
 }
 assert.ok(html.includes("padding-bottom:max(36px,calc(env(safe-area-inset-bottom,0px) + 12px))"));
 assert.ok(html.includes("padding-bottom:max(14px,calc(env(safe-area-inset-bottom,0px) + 6px))"));
}
console.log("PASS: five stopped-traffic scenarios at reported road 502 junction and mobile control clearance.");

// Global junction drawing audit: every authored road, every non-tram sign,
// every roundabout from a nearby real start and the actual map selection.
{
 let clipped=0;
 for(const r of E.roads){
  const range=E.roadMarkingRange(r);
  assert.ok(Number.isFinite(range.start)&&Number.isFinite(range.end)&&range.start>=0&&range.start<=r.len+1e-8&&range.end>=-1e-8&&range.end<=r.len+1e-8,"valid marking bounds "+r.id);
  if(r.feature.roundabout||range.end<=range.start+.2)continue;
  if(range.start>6||r.len-range.end>6)clipped++;
  for(const [node,u] of [[r.A,range.start],[r.B,range.end]])for(const o of node.edges){
   if(o===r)continue;
   const a=E.direct(r,r.A===node?1:-1),b=E.direct(o,o.A===node?1:-1);
   if(Math.cos(a.a-b.a)<-.985)continue;
   for(const offset of [-r.width*.48,0,r.width*.48]){
    const p=E.lane(r,1,u,offset),d=E.projection(o,p.x,p.y);
    assert.ok(d.t<-.25||d.t>o.len+.25||Math.abs(d.side)>=o.width/2+.20,"marking overlap "+r.id+" / "+o.id);
   }
  }
 }
 assert.ok(clipped>100,"acute/large junctions need adaptive clipping");
 for(const sign of E.signs.filter(s=>!s.visualOnly)){
  assert.ok(!E.roadsNear(sign.x,sign.y,20).some(r=>r!==sign.r&&E.projection(r,sign.x,sign.y).dist<r.width/2+.45),"sign on adjacent carriageway "+sign.r.id+" "+sign.code);
 }
 const t=E.fresh(B),loc=E.locate(t.x,t.y,t.a);
 for(const q of E.roundabouts){
  const name=q.name,geometry=E.roundaboutGeometry(q);
  assert.ok(geometry.inner>0&&geometry.inner<q.r&&geometry.outer>q.r);
  const roads=E.roads.filter(r=>r.name===name);
  assert.ok(roads.length>=16&&roads.every(r=>r.oneway&&r.feature.roundabout));
  const start=E.locate(E.towns[q.town].x+2.25,E.towns[q.town].y+450,-Math.PI/2)||loc;
  const target=E.gpsRoadTarget(name,start,B),route=target&&E.gpsPlan(start,target,B);
  assert.ok(target&&route&&E.roads[target.road].name===name&&route.meters>0,"reachable "+name);
 }
 assert.ok(html.includes('rings.label="Ronda"')&&html.includes('E.approachStopDistance(r,dir)'));
}
console.log("PASS: all road marking bounds, all roadside signs, and all reachable roundabouts.");

// Roundabout entry/exit previously bypassed the lane connector entirely,
// moving the vehicle sideways by the approach's lane offset at a graph node.
{
 const arms=E.roads.filter(r=>!r.feature.roundabout&&[r.A,r.B].some(n=>n.type==="roundabout"));
 assert.equal(arms.reduce((n,r)=>n+Number(r.A.type==="roundabout")+Number(r.B.type==="roundabout"),0),E.roundabouts.reduce((n,q)=>n+(q.approaches?.length||3),0));
 for(const arm of arms)for(const dir of [1,-1].filter(dir=>E.direct(arm,dir).to.type==="roundabout")){
  const node=E.direct(arm,dir).to;
  const next=node.edges.find(r=>r.feature.roundabout&&r.A===node),prev=node.edges.find(r=>r.feature.roundabout&&r.B===node);
  for(const [r,d,out,signal] of [[arm,dir,E.direct(next,1),0],[prev,1,E.direct(arm,-dir),1]])for(const kind of ["car","bus"]){
   if(!E.gpsAllowed(r,d,B)||!E.gpsAllowed(out.r,out.dir,B))continue;
   const nominal=kind==="bus"?7.5:5.25,n={kind,road:r.id,dir:d,d:r.len-Math.min(nominal,r.len*.43)};
   const c=E.turnConnector(r,d,out,n);assert.ok(c,"roundabout connector "+arm.id);assert.equal(c.signal,signal);
   const first=E.turnPoint(c,0),last=E.turnPoint(c,c.length),origin=E.npcPoint(n),destination=E.ringPose(out.r,c.end)||E.lane(out.r,out.dir,c.end,out.r.ramp?0:out.r.width*.25);
   assert.ok(Math.hypot(first.x-origin.x,first.y-origin.y)<1e-7);
   assert.ok(Math.hypot(last.x-destination.x,last.y-destination.y)<1e-7);
   assert.ok(Math.abs(E.ang(first.a-E.npcHeading(n)))<1e-7&&Math.abs(E.ang(last.a-(destination.a??out.a)))<1e-7);
   for(let i=0;i<=32;i++){const p=E.turnPoint(c,c.length*i/32);assert.ok(E.roadsNear(p.x,p.y,20).some(r=>E.projection(r,p.x,p.y).dist<=r.width/2+.1),"roundabout curve stays on pavement");}
  }
 }
 // Exercise real autonomous entry and exit, not only curve construction.
 for(const kind of ["car","bus"]){
  const arm=arms[0],dir=arm.B.type==="roundabout"?1:-1,q=E.direct(arm,dir),g=E.fresh(B);
  Object.assign(g,E.lane(arm,dir,arm.len-60));g.a=q.a;g.worldT=.1;g.emergencyNext=1e9;
  const n={id:"smooth-ring-"+kind,kind,road:arm.id,dir,d:arm.len-14,v:3,wait:2};g.traffic=[n];
  let prior=E.npcPoint(n),entry=false,exit=false,ring=false;
  for(let i=0;i<2400;i++){
   E.advanceWorld(g,.025);g.traffic=g.traffic.filter(o=>o.id===n.id);
   const p=E.npcPoint(n);assert.ok(Math.hypot(p.x-prior.x,p.y-prior.y)<.35,"no lateral teleport at roundabout");prior=p;
   assert.ok(!n.crashed);
   if(n.turn&&n.turn.signal===0&&E.roads[n.turn.road].feature.roundabout)entry=true;
   if(E.roads[n.road].feature.roundabout)ring=true;
   if(n.turn&&n.turn.signal===1&&E.roads[n.road].feature.roundabout&&!E.roads[n.turn.road].feature.roundabout)exit=true;
   if(ring&&!E.roads[n.road].feature.roundabout)break;
  }
  assert.ok(entry&&ring&&exit&&!E.roads[n.road].feature.roundabout,"autonomous entry and exit "+kind);
 }
}
console.log("PASS: continuous roundabout entry/exit on all 72 arms, car and bus, correct signals and real NPC motion.");
{
 let links=0;
 for(const r of E.roads.filter(r=>r.feature.roundabout)){
  const next=r.B.edges.find(s=>s.feature.roundabout&&s.A===r.B),a=E.ringPose(r,r.len),b=E.ringPose(next,0);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-6);assert.ok(Math.abs(E.ang(a.a-b.a))<1e-7);
  for(const kind of ["car","bus"])for(let i=0;i<=16;i++){
   const n={kind,road:r.id,dir:1,d:r.len*i/16},p=E.npcPoint(n),q=E.ringPose(r,n.d);
   assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<1e-7);assert.ok(Math.abs(E.ang(E.npcHeading(n)-q.a))<1e-7);
   assert.ok(E.projection(r,p.x,p.y).dist<r.width/2);
  }
  links++;
 }
 assert.equal(links,E.roads.filter(r=>r.feature.roundabout).length);
 console.log("PASS: continuous circle and tangent at all "+links+" ring joins, for cars and buses.");
}

// User report: signed training balance, errors do not end a road mission,
// and a bus leaving an actual bay cooperates with stopped and moving followers.
{
 const g=E.fresh(B);assert.ok(E.startMission(g,1));const originalStart=g.mission.start;
 g.x=13997.75;g.v=4;for(let i=0;i<40;i++)E.step(g,{gas:true},.025,false);
 assert.ok(g.mission.errors>0&&g.score<100);assert.equal(g.mission.phase,"drive");assert.equal(g.mission.start,originalStart);
 assert.ok(F.points(g)<0);const debt=F.deductions(g);
 F.advance(g,10000);assert.equal(g.earned,50);assert.equal(F.points(g),50-debt);
 g.mission.phase="failed";const resumed=E.fresh(B);resumed.dist=g.dist;E.restoreMissionState(resumed,JSON.parse(JSON.stringify(g)));assert.equal(resumed.mission.phase,"drive");
 g.mission.reason="Niepoprawna odpowiedź ABC.";const failed=E.fresh(B);failed.dist=g.dist;E.restoreMissionState(failed,g);assert.equal(failed.mission.phase,"complete");assert.equal(failed.mission.quizOk,false);
 assert.ok(html.includes("roundPoints:g.gameWon?0:F.points(g)")&&html.includes("g.bank+(g.gameWon?0:F.points(g))")&&html.includes("point-details"));
}
{
 const stops=E.busStops.filter(s=>s.name.includes("Słoneczna")&&s.name.includes("Owidz")).slice(0,3);
 assert.equal(stops.length,3);
 for(const stop of stops){
  const r=E.roads[stop.road],route=E.busRoutes[stop.routes[0]],i=route.legs.findIndex(l=>l.stop===stop.id);
  assert.ok(i>=0);
  for(const [distance,speed] of [[10,0],[12,0],[28,7]]){
   const g=E.fresh(B);Object.assign(g,E.lane(r,stop.dir,stop.d-42));g.a=E.direct(r,stop.dir).a;g.worldT=.1;g.emergencyNext=1e9;
   const bus={id:"bus-merge",kind:"bus",route:route.id,routeIndex:i,road:r.id,dir:stop.dir,d:stop.d,v:0,dwell:9,wait:0,served:false,signal:-1};
   const car={id:"bus-follow",kind:"car",road:r.id,dir:stop.dir,d:stop.d-distance,v:speed,wait:0,signal:0};
   g.traffic=[bus,car];
   let merged=false;
   for(let j=0;j<500;j++){
    E.advanceWorld(g,.05);g.traffic=g.traffic.filter(n=>n===bus||n===car);
    assert.ok(!bus.crashed&&!car.crashed,"bus/car collision "+stop.id+" "+distance);
    if(bus.served&&bus.d>=stop.d+E.busBayPose(bus,r).span-.2){merged=true;break;}
   }
   assert.ok(merged,"bus must leave bay "+stop.id+" "+distance);
  }
  const n={id:"blocked-bus",kind:"bus",route:route.id,routeIndex:i,road:r.id,dir:stop.dir,d:stop.d,v:0,dwell:12,served:false,signal:-1};
  const blocked={id:"occupied-lane",kind:"car",road:r.id,dir:stop.dir,v:0,...E.lane(r,stop.dir,stop.d+2),length:4.5,width:1.85,a:E.direct(r,stop.dir).a};
  assert.equal(E.busMergeBlocked(r,n,[blocked]),true);
 }
}
console.log("PASS: continuous missions, negative training points, and nine real bus-bay departures without collisions.");

// Signal lamps: 5 seconds, short grace for assessment, not a permanent exemption.
{
 const g=E.fresh(B);E.signal(g,-1);
 for(let i=0;i<199;i++)E.step(g,{},.025,false);
 assert.equal(g.signal,-1);E.step(g,{},.025,false);assert.equal(g.signal,0);assert.equal(E.signalEvidence(g),-1);
 for(let i=0;i<39;i++)E.advanceWorld(g,.05);
 assert.equal(E.signalEvidence(g),-1);E.advanceWorld(g,.05);assert.equal(E.signalEvidence(g),0);
 E.signal(g,1);E.signal(g,1);assert.equal(E.signalEvidence(g),0);
 E.signal(g,-1);E.signal(g,1);assert.equal(E.signalEvidence(g),1);
 const a=passGame();E.signal(a,-1);E.signal(a,-1); // start from a clean signal
 E.signal(a,-1);
 for(let i=0;i<100;i++)E.advanceWorld(a,.05);
 // Keep the exact safe test geometry independent of NPC motion during the clock.
 const probe=passGame();probe.signal=0;probe.lastSignal=-1;probe.signalGrace=1.5;
 E.startMission(probe,1);
 for(let i=0;i<20;i++)E.playerPass(probe,E.locate(probe.x,probe.y,probe.a),.05);
 assert.ok(probe.pass,"cyclist pass recognized after automatic expiry");
 assert.equal(probe.score,100);assert.equal(probe.mission.phase,"drive");
 const unsafe=passGame(true);unsafe.signal=0;unsafe.lastSignal=-1;unsafe.signalGrace=1.5;
 for(let i=0;i<20;i++)E.playerPass(unsafe,E.locate(unsafe.x,unsafe.y,unsafe.a),.05);
 assert.ok(!unsafe.pass&&unsafe.score<100,"oncoming danger remains penalized");
 const stale=passGame();stale.signal=0;stale.lastSignal=-1;stale.signalGrace=0;
 for(let i=0;i<20;i++)E.playerPass(stale,E.locate(stale.x,stale.y,stale.a),.05);
 assert.ok(!stale.pass&&stale.score<100,"expired evidence is not perpetual");
}
console.log("PASS: five-second signals, two-second automatic grace, cyclist overtaking and mission continuity, cancellation and opposing hazards.");

// Straight road: recover from modest heading drift in either direction without
// movement correction, wrong-lane attraction, or interference with the driver.
{
 const r=E.roads.find(r=>!r.oneway&&!r.station&&!r.ramp&&!r.feature.parking&&!r.feature.closed&&!r.feature.roundabout&&!r.feature.narrow&&r.len>1200&&r.width>=9);
 assert.ok(r);
 for(const dir of [1,-1])for(const error of [-.095,.095]){
  const g=E.fresh(B),q=E.direct(r,dir),offset=r.width*.25;
  Object.assign(g,E.lane(r,dir,250,offset));g.a=q.a+error;g.v=10;
  let assisted=false;
  for(let i=0;i<320;i++){
   const x=g.x,y=g.y;E.step(g,{gas:true},.025,false);assisted||=g.laneAssist;
   assert.ok(Math.hypot(g.x-x,g.y-y)<=g.v*.025+1e-6,"no position correction");
   const p=E.locate(g.x,g.y,g.a);assert.ok(p&&p.r===r&&p.side*dir>.35,"stay in correct lane");
  }
  assert.ok(assisted);assert.ok(Math.abs(E.ang(g.a-q.a))<.02);
  const before=g.a;E.step(g,{gas:true,right:true},.025,false);assert.ok(!g.laneAssist&&E.ang(g.a-before)>0);
 }
 const q=E.direct(r,1),wrong=E.fresh(B);
 Object.assign(wrong,E.lane(r,1,250,-r.width*.25));wrong.a=q.a+.05;wrong.v=5;
 E.step(wrong,{gas:true},.025,false);assert.ok(!wrong.laneAssist);
 const passing=E.fresh(B);Object.assign(passing,E.lane(r,1,250));passing.a=q.a+.08;passing.v=5;E.signal(passing,-1);
 E.step(passing,{gas:true},.025,false);assert.ok(!passing.laneAssist);
 passing.signal=0;passing.lastSignal=-1;passing.signalGrace=1.5;
 const priorError=Math.abs(E.ang(passing.a-q.a));
 for(let i=0;i<24;i++)E.step(passing,{gas:true},.025,false);
 assert.ok(passing.signalGrace>0&&passing.laneAssist);
 assert.ok(Math.abs(E.ang(passing.a-q.a))<priorError);
}
console.log("PASS: gentle straight-line stability both directions, no teleport, manual priority and no wrong-lane attraction.");

// iOS native touch stream, with duplicate PointerEvents and capture loss.
// Reuse the actual browser script and synthetic DOM; this is not physical Safari.
{
 const savedNav=nav.maxTouchPoints;nav.maxTouchPoints=5;
 const sent=[],signals=[],original=E.step,originalSignal=E.signal;
 E.step=(g,k,dt,...rest)=>{sent.push({...k});return original(g,k,dt,...rest);};
 E.signal=(g,d)=>{signals.push(d);return originalSignal(g,d);};
 startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
 messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
 doc.getElementById("road-quiz-0").onclick();
 const sl=controls.find(b=>b.dataset.signal==="-1"),sr=controls.find(b=>b.dataset.signal==="1");
 const touch=(b,type,id)=>b.handlers[type]({changedTouches:[{identifier:id}],preventDefault(){}});
 nextFrame(100);
 pointer(gas,"pointerdown",2001);touch(gas,"touchstart",41);
 nextFrame(150);
 assert.ok(sent.some(k=>k.gas));
 sent.length=0;
 for(let j=0;j<3;j++){
  const b=j%2?left:right,indicator=j%2?sl:sr,id=50+j;
  pointer(b,"pointerdown",2100+j);touch(b,"touchstart",id);
  pointer(indicator,"pointerdown",2200+j);touch(indicator,"touchstart",70+j);
  documentHandlers.pointercancel({pointerId:2100+j});
  pointer(b,"lostpointercapture",2100+j);
  touch(indicator,"touchend",70+j);touch(b,"touchend",id);
  nextFrame(200+j*100);nextFrame(250+j*100);
  assert.ok(sent.some(k=>k.gas&&(j%2?k.left:k.right)),"touch steering with held gas");
  assert.equal(signals.length,j+1,"one signal per native touch, not duplicate pointer");
  sent.length=0;
 }
 documentHandlers.touchend({changedTouches:[{identifier:41}]});
 nextFrame(500);assert.ok(sent.length&&sent.every(k=>!k.gas&&!k.left&&!k.right),"released all touch input");
 E.step=original;E.signal=originalSignal;nav.maxTouchPoints=savedNav;
}
console.log("PASS: independent native touches, duplicate pointer rejection and steering/signals while holding gas.");

// Reported regression: the first press while accelerating, including a
// multi-target TouchEvent and a pointer-only event in a touch-capable browser.
{
 const savedNav=nav.maxTouchPoints;nav.maxTouchPoints=5;
 const samples=[],signals=[],original=E.step,originalSignal=E.signal;
 E.step=(g,k,dt,...rest)=>{const a=g.a;const result=original(g,k,dt,...rest);samples.push({k:{...k},yaw:E.ang(g.a-a),v:g.v});return result;};
 E.signal=(g,d)=>{signals.push(d);return originalSignal(g,d);};
 startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
 messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
 doc.getElementById("road-quiz-0").onclick();
 const sl=controls.find(b=>b.dataset.signal==="-1"),sr=controls.find(b=>b.dataset.signal==="1");
 const evt=(touches,target)=>({target,changedTouches:touches,preventDefault(){}});
 const finger=(identifier,target)=>({identifier,target});
 nextFrame(100);
 const both=evt([finger(501,gas),finger(502,right)],gas);
 documentHandlers.touchstart(both);gas.handlers.touchstart(both);
 nextFrame(150);
 assert.ok(samples[0]?.k.gas&&samples[0]?.k.right&&samples[0]?.k.touchSteerStart,"first simultaneous touch reaches first step");
 documentHandlers.touchend(evt([finger(502,right)],right));nextFrame(200);nextFrame(250);
 assert.ok(samples.some(x=>x.k.gas&&x.k.right&&x.yaw>0),"first press actually turns car");
 samples.length=0;
 pointer(left,"pointerdown",602);pointer(sl,"pointerdown",603);
 const paired=evt([finger(503,left),finger(504,sl)],left);
 documentHandlers.touchstart(paired);left.handlers.touchstart(paired);
 pointer(left,"lostpointercapture",602);documentHandlers.pointercancel({pointerId:603});
 nextFrame(300);
 assert.ok(samples[0]?.k.gas&&samples[0]?.k.left&&samples[0]?.k.touchSteerStart,"first left touch with held gas");
 assert.equal(signals.length,1);assert.equal(signals[0],-1);
 documentHandlers.touchend(evt([finger(503,left),finger(504,sl)],left));
 nextFrame(350);nextFrame(400);samples.length=0;
 pointer(right,"pointerdown",604);pointer(sr,"pointerdown",605);
 nextFrame(450);
 assert.ok(samples[0]?.k.gas&&samples[0]?.k.right&&samples[0]?.k.touchSteerStart);
 assert.equal(signals.length,2);assert.equal(signals[1],1);
 pointer(right,"pointerup",604);pointer(sr,"pointerup",605);nextFrame(500);nextFrame(550);
 documentHandlers.touchend(evt([finger(501,gas)],gas));samples.length=0;nextFrame(600);
 assert.ok(samples.length&&samples.every(x=>!x.k.gas&&!x.k.right&&!x.k.left),"release leaves no stuck controls");
 E.step=original;E.signal=originalSignal;nav.maxTouchPoints=savedNav;
}
{
 const r=E.roads.find(r=>!r.oneway&&r.len>1200&&!r.feature.closed&&!r.feature.parking&&!r.ramp&&!r.station&&r.width>=9);
 for(const dir of [1,-1])for(const turn of [-1,1]){
  const q=E.direct(r,dir),g=E.fresh(B);Object.assign(g,E.lane(r,dir,300));g.a=q.a;g.v=50/3.6;
  for(let i=0;i<5;i++)E.step(g,{gas:true,[turn===1?"right":"left"]:true,touchSteerStart:i===0},.025,false);
  assert.ok(E.ang(g.a-q.a)*turn>.020,"single 125 ms touch makes a perceptible correction at 50 km/h");
  assert.ok(Math.abs(E.ang(g.a-q.a))<.09,"bounded correction");
 }
}
console.log("PASS: first simultaneous touch, independent targets, pointer fallback, native dedup and measurable first steering pulse.");


// Global junction regression: a vehicle following a straight, legal lane
// cannot be reassigned to a crossing road merely because its centreline is closer.
// Includes both travel directions and shallow junction angles.
{
 let samples=0;
 for(const node of E.nodes){
  if(node.edges.length<3||node.type==="roundabout")continue;
  for(const r of node.edges){
   if(r.feature.parking||r.station||r.ramp||r.feature.roundabout||r.feature.closed||r.len<20)continue;
   const q=E.direct(r,r.B===node?1:-1);
   if(r.oneway&&q.dir===-1)continue;
   const exit=node.edges.filter(b=>b!==r).map(b=>E.direct(b,b.A===node?1:-1)).find(b=>
    Math.abs(E.ang(b.a-q.a))<.05&&(!b.r.oneway||b.dir===1)&&!b.r.feature.parking&&!b.r.feature.closed&&b.r.len>20);
   if(!exit)continue;
   for(const d of [.25,.75,1.5,2.5,3.5,5]){
    for(const [road,dir,along] of [[r,q.dir,r.len-d],[exit.r,exit.dir,d]]){
     const p=E.lane(road,dir,along),loc=E.locate(p.x,p.y,q.a);
     assert.ok(loc&&(loc.r===r||loc.r===exit.r),"incorrect road assignment at node "+node.id+" on "+r.id+" to "+exit.r.id);
     assert.ok(!loc.r.oneway||loc.dir===1,"false wrong-way assignment");
     samples++;
    }
   }
  }
 }
 assert.ok(samples>=40000,"global coverage of straight junction lanes");
 // Actual opposite-direction travel on an isolated one-way carriageway
 // must still be recognized as such; heading scoring is not a legal exemption.
 const r=E.roads.find(r=>r.oneway&&!r.ramp&&!r.feature.roundabout&&r.len>100);
 const p=E.lane(r,1,r.len/2),loc=E.locate(p.x,p.y,E.ang(r.a+Math.PI));
 assert.equal(loc.r.id,r.id);assert.equal(loc.dir,-1);
 assert.ok(E.R.access(r.tag,E.R.vehicles.find(v=>v.cat==="B"),true)?.code);
 console.log("PASS: "+samples+" straight-junction samples, no false road switches; real wrong-way direction preserved.");
}


// All twelve bypasses: no narrow fork at a shared junction; preserve the
// directed graph, existing road IDs and legacy saved positions on changed roads.
{
 const oldLayout=[[[0,-600],[240,-860],[1450,-860],[1650,-280],[1280,0]],[[1280,0],[1750,120],[1750,1050],[350,1050],[0,600]],[[0,600],[-350,1050],[-1600,1050],[-1700,160],[-1000,0]],[[-1000,0],[-1700,-160],[-1600,-1050],[-350,-1050],[0,-600]]];
 let migrated=0,junctions=0;
 for(const town of E.towns){
  const list=E.roads.filter(r=>r.feature.bypassTown===town.id);
  assert.equal(list.length,16);
  for(const [i,r] of list.entries()){
   assert.equal(r.id,3166+town.id*16+i);
   const next=list[(i+1)%list.length];
   if(r.B!==next.A){
    const route=E.gpsPlan({r,dir:1,u:r.len-1},{road:next.id,u:1,label:next.name},B);
    assert.ok(route&&route.legs.some(l=>E.roads[l.road].feature.roundabout),"bypass continues through its roundabout");
   }
   assert.ok(E.gpsAllowed(r,1,B)&&E.gpsAllowed(r,-1,B));
  }
  const nodes=new Set(list.flatMap(r=>[r.A,r.B]));
  for(const node of nodes){
   if(node.edges.length<3)continue;
   junctions++;
   for(const a of node.edges.filter(r=>r.feature.bypass))for(const b of node.edges){
    if(a===b||b.feature.roundabout)continue;
    const p=E.direct(a,a.A===node?1:-1),q=E.direct(b,b.A===node?1:-1);
    assert.ok(Math.abs(E.ang(p.a-q.a))>=35*Math.PI/180,"bypass acute junction "+node.id);
   }
  }
  for(const dir of [1,-1]){
   const from=dir===1?list[0]:list[1],to=dir===1?list[1]:list[0];
   const pos=E.lane(from,dir,from.len*.5),targetU=to.len*.5,goal=E.lane(to,1,targetU,0);
   const route=E.gpsPlan(E.locate(pos.x,pos.y,E.direct(from,dir).a),{road:to.id,u:targetU,...goal,label:to.name},B);
   assert.ok(route&&route.legs.some(l=>l.road===to.id&&l.dir===dir),"bypass accessible both ways");
  }
  const surveyX=14000+(town.id%4)*24000,surveyY=22000+Math.floor(town.id/4)*28000;
  const prev=oldLayout.flatMap((p,i)=>i?p.slice(1):p).map(([x,y])=>({x:surveyX+x,y:surveyY+y}));
  for(const [i,r] of list.entries()){
   const a=prev[i],b=prev[i+1],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
   if(Math.hypot(a.x-r.A.x+town.x-surveyX,a.y-r.A.y+town.y-surveyY)<.01&&Math.hypot(b.x-r.B.x+town.x-surveyX,b.y-r.B.y+town.y-surveyY)<.01)continue;
   for(const dir of [1,-1]){
    const oldPose=E.orientedPoint(a.x+dx*.5,a.y+dy*.5,angle,0,dir*r.width*.25);
    const saved={...oldPose,a:E.ang(angle+(dir===1?0:Math.PI)),dist:12345,earned:50,gameLost:20,fuel:37,mission:{id:1,target:{road:r.id,u:len*.75}}};
    const restored=E.migrateRoadGeometry(saved,undefined),p=E.locate(restored.x,restored.y,restored.a);
    assert.ok(p&&p.r.id===r.id&&p.dir===dir,"saved bypass position "+r.id);
    assert.ok(Math.abs(p.u-r.len*.5)<.02&&Math.abs(p.side*dir-r.width*.25)<.02);
    assert.ok(Math.abs(restored.mission.target.u-r.len*.75)<.02);
    assert.equal(restored.dist,saved.dist);assert.equal(restored.fuel,saved.fuel);assert.equal(restored.earned,saved.earned);assert.equal(restored.gameLost,saved.gameLost);
    assert.equal(E.migrateRoadGeometry(restored,E.ROAD_GEOMETRY_REVISION),restored);
    migrated++;
   }
  }
 }
 assert.ok(junctions>=97);assert.ok(migrated>=192);
 const townSave={...E.fresh(B),y:22300};const unchanged=E.migrateRoadGeometry(townSave,undefined);
 assert.equal(unchanged.x,townSave.x);assert.equal(unchanged.y,townSave.y);assert.equal(unchanged.a,townSave.a);
 console.log("PASS: 12 bypasses linked through roundabouts, all multi-arm gateways replaced, legacy lane positions migrated; stable IDs, both-way routing and progress.");
}


// Newly materialized buses must already have the correct service phase.
// Verify all lines and the actual first autonomous physics frame.
{
 let samples=0,departed=0,approaching=0,frames=0,framesForRoute=-1;
 for(const route of E.busRoutes){
  for(let t=0;t<3600;t+=15){
   const n=E.busAt(route,t),r=E.roads[n.road],pose=E.busBayPose(n,r);
   samples++;
   if(!pose)continue;
   const delta=n.d-pose.stop.d;
   assert.equal(n.served,delta>0,"scheduled bus service phase "+route.name);
   const p=E.npcPoint(n);
   if(delta>=pose.span){
    const lane=E.roadPose(r,n.dir===1?n.d:r.len-n.d,n.dir*r.width*.25);
    assert.ok(Math.hypot(p.x-lane.x,p.y-lane.y)<1e-6,"bus must stay on lane beyond bay");
    assert.ok(Math.abs(E.ang(E.npcHeading(n)-lane.a-(n.dir===1?0:Math.PI)))<1e-6);
    assert.equal(n.signal,0);
    departed++;
   }else if(delta>0){
    assert.ok(n.v*n.v<=2*.95*delta+1e-7);
    assert.equal(n.signal,pose.lateral-r.width*.25>.15?-1:0);
   }else if(delta>=-pose.span){
    assert.ok(n.v*n.v<=Math.max(0,4*(-delta-.15))+1e-7);
    approaching++;
   }
   // A representative downstream spawn on every route must have continuous
   // motion and heading when the real NPC update (including collisions) runs.
   if(delta>pose.span+2&&r.len-n.d>18&&framesForRoute!==route.id){
    const g=E.fresh(B);Object.assign(g,E.lane(r,n.dir,n.d-40));g.a=E.direct(r,n.dir).a;g.worldT=100.1;g.emergencyNext=1e9;g.traffic=[n];
    E.advanceWorld(g,.05);
    const q=E.npcPoint(n);
    assert.ok(g.traffic.includes(n)&&!n.crashed);
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<.5,"first physics frame may not teleport "+route.name);
    assert.ok(n.served);
    framesForRoute=route.id;frames++;
   }
  }
 }
 assert.ok(samples>=E.busStops.length*13&&departed>E.busStops.length*3.4&&approaching>E.busStops.length*.4&&frames>=70,JSON.stringify({samples,departed,approaching,frames}));
 console.log("PASS: all bus routes spawn with correct stop phase, no lateral teleport; "+samples+" sampled positions, "+frames+" real NPC first frames.");
}

// Real roadside profiles, left-shoulder walking and independent designated cycle tracks.
{
 const village=E.roads.filter(r=>E.roadsideProfile(r)?.village),cycle=E.roads.filter(r=>E.roadsideProfile(r)?.cycle);
 assert.ok(village.length>=40);assert.ok(cycle.length>=100);
 let ruralChecks=0,cycleChecks=0,walkChecks=0;
 for(const r of [...village,...cycle]){
  const f=E.roadsideProfile(r),g={...E.lane(r,1,(f.start+f.end)/2,0),worldT:0};
  assert.ok(f.start>=0&&f.end<=r.len&&f.end>f.start);
  assert.ok(!r.motorway&&!r.expressway&&!r.ramp);
  for(let time=0;time<90;time+=9){
   g.worldT=time;
   for(const p of E.walkersNear(g,200).filter(p=>p.road===r.id)){
    const q=E.projection(r,p.x,p.y);
    if(!p.turning)assert.ok(Math.abs(Math.abs(q.side)-f.walkOffset)<f.walkWidth/2);
    if(f.village){assert.ok(p.reflective&&p.onShoulder);if(!p.turning){assert.ok(q.side*p.dir<0);assert.ok(Math.abs(E.ang(p.a-E.direct(r,p.dir).a))<1e-8);}else assert.ok(p.crossing||Math.abs(q.side)>r.width/2);ruralChecks++;}
    else {assert.ok(p.onSidewalk&&!p.reflective);walkChecks++;}
   }
   for(const p of E.cyclePathRidersNear(g,200).filter(p=>p.road===r.id)){
    const route=E.cycleRoutes[p.route],track=E.cycleSegmentsNear(p.x,p.y,2).filter(s=>s.route===route.id);
    assert.ok(p.onCycleTrack&&track.some(s=>E.projection(s,p.x,p.y).dist<1.3));
    const next=E.cyclePathRidersNear({...g,worldT:time+.1},200).find(n=>n.id===p.id);
    if(next){
     const moved=Math.hypot(next.x-p.x,next.y-p.y),along=next.progress-p.progress;
     assert.ok(along>0&&along<=Math.max(p.v,next.v)*.1+.00001);
     assert.ok(moved<=along+.00001&&moved>=along*.92);
    }
    cycleChecks++;
   }
  }
  if(f.cycle){
   assert.ok(f.cycleOffset-f.cycleWidth/2>f.walkOffset+f.walkWidth/2);
   const signs=E.signs.filter(s=>s.r===r&&s.cycleTrack);
   assert.ok(signs.every(s=>s.visualOnly&&E.signSiteClear(s)));
   assert.ok(!E.signsAhead({r,dir:1,u:0},r.len).some(s=>s.code==="C-13"||s.code==="C-13a"));
  }
 }
 assert.ok(ruralChecks>100&&cycleChecks>100&&walkChecks>100);
 assert.ok(html.includes("E.roadsideProfile(r)")&&html.includes("E.cyclePathRidersNear(actorView")&&html.includes("p.reflective")&&html.includes('code==="C-13a"'));
 console.log("PASS: "+village.length+" village shoulder segments, "+cycle.length+" separated cycle-track segments; "+ruralChecks+" legal pedestrian samples and "+cycleChecks+" cycle samples.");
}

// Parked-car impact, towing, checkpoint restore, and per-session isolation.
{
 const p=E.parkedCars[0],q=E.fresh(B),safe={x:q.x,y:q.y,a:q.a};
 Object.assign(q,{x:p.x,y:p.y,a:p.a});assert.equal(E.parkedCollision(q)?.id,p.id);
 assert.ok(E.startAccident(q,safe,()=>0,E.parkedCollision(q)));
 assert.ok(q.accident.wreck.parked);assert.equal(q.accident.wreck.id,p.id);
 assert.ok(!p.crashed&&E.parkedNear(p.x,p.y,2,q).some(n=>n.id===p.id),"static world remains untouched");
 assert.ok(E.accidentVehicles(q).some(o=>o.n.id===p.id&&o.n.crashed));
 const reload=E.fresh(B);Object.assign(reload,JSON.parse(JSON.stringify(q)));reload.traffic=[];
 E.restoreParkedDamage(reload,reload);
 assert.ok(E.accidentVehicles(reload).some(o=>o.n.id===p.id&&o.n.crashed));
 for(let i=0;i<3;i++){assert.ok(E.answerAccident(reload,reload.accident.orders[i].indexOf(0)));assert.ok(E.nextAccidentQuestion(reload));}
 E.tickAccident(reload,2.4);assert.ok(!reload.accident.wreck.loaded);assert.ok(E.recoveryControls(reload,p.id));
 E.tickAccident(reload,.1);assert.ok(!reload.accident.wreck.loaded);assert.ok(!E.parkedNear(p.x,p.y,2,reload).some(n=>n.id===p.id));assert.ok(E.accidentVehicles(reload).some(o=>o.n.id===p.id&&!o.n.towed),"parked wreck remains visible in recovery custody");
 assert.ok(E.accidentVehicles(reload).some(o=>o.n.id===p.id&&!o.n.towed),"wreck identity remains visible until actual loading completes");
 const post=E.fresh(B);Object.assign(post,JSON.parse(JSON.stringify(reload)));post.traffic=[];E.restoreParkedDamage(post,{removedParked:[p.id,p.id,"invalid",null]});
 assert.equal(post.removedParked.length,1);assert.ok(!E.parkedNear(p.x,p.y,2,post).some(n=>n.id===p.id));
 E.tickAccident(post,5);assert.ok(!post.accident&&!post.done);assert.ok(!E.parkedNear(p.x,p.y,2,post).some(n=>n.id===p.id));
 assert.ok(E.parkedNear(p.x,p.y,2,E.fresh(B)).some(n=>n.id===p.id));
 const n=E.fresh(B),r=E.locate(n.x,n.y,n.a).r,actor={id:"restore-moving",road:r.id,dir:1,d:30,kind:"car",v:4,color:"#888888"};n.traffic=[actor];
 assert.ok(E.startAccident(n,{x:n.x,y:n.y,a:n.a},()=>0,actor));assert.ok(!E.accidentVehicles(n).some(o=>o.n.id===actor.id));
 n.traffic=[];E.restoreParkedDamage(n,n);assert.ok(E.accidentVehicles(n).some(o=>o.n.id===actor.id&&o.n.crashed));
 assert.ok(html.includes("E.restoreParkedDamage(g,a)")&&html.includes("E.parkedNear(camera.x,camera.y,sight+15,g)"));
 console.log("PASS: parked collision, wreck visibility across save/reload, tow removes collision and rendered car, no global mutation.");
}

// First-frame cycle track, shelter clearance, visible shoulders at every village gateway.
{
 const g=E.fresh(B),r=E.locate(g.x,g.y,g.a).r,f=E.roadsideProfile(r);
 assert.ok(f?.sidewalk&&f.cycle,"cycle track visible from the default city spawn");
 assert.ok(E.projection(r,g.x,g.y).u>f.start&&E.projection(r,g.x,g.y).u<f.end);
 const arterials=E.roads.filter(r=>r.name.startsWith("Droga Regionalna ")&&E.roadsideProfile(r)?.cycle);
 assert.ok(arterials.length>=72);
 const busRoads=new Set(E.busStops.map(s=>s.road));
 for(const r of E.roads){
  const f=E.roadsideProfile(r);if(!f?.sidewalk||!busRoads.has(r.id))continue;
  assert.ok(f.walkOffset-f.walkWidth/2>=r.width/2+4.75+.1,"footway outside shelter");
  if(f.cycle)assert.ok(f.cycleOffset-f.cycleWidth/2>f.walkOffset+f.walkWidth/2);
 }
 const approach=E.roads.filter(r=>E.roadsideProfile(r)?.villageApproach);
 assert.ok(approach.length>=30);
 let samples=0,gateways=0;
 for(const v of E.villages){
  const local=approach.filter(r=>[r.A,r.B].some(n=>Math.hypot(n.x-v.anchor[0],n.y-v.anchor[1])<.05));
  assert.ok(local.length>=2,"village "+v.name+" has no walkable approach");gateways++;
 }
 for(const r of approach)for(const f of E.roadsideRanges(r)){
  assert.ok(f.end-f.start<=640&&f.end<=r.len);
  const g={...E.lane(r,1,(f.start+f.end)/2,0),worldT:0};
  for(let time=0;time<=20;time+=5){
   const actors=E.walkersNear({...g,worldT:time},180).filter(p=>p.road===r.id);
   assert.ok(actors.length>0);assert.equal(new Set(actors.map(p=>p.id)).size,actors.length);
   for(const p of actors){const q=E.projection(r,p.x,p.y);assert.ok(p.reflective&&p.onShoulder&&(p.turning||q.side*p.dir<0));assert.ok(E.roadsideRanges(r).some(f=>q.u>=f.start-1e-6&&q.u<=f.end+1e-6));samples++;}
  }
 }
 assert.ok(gateways===E.villages.length&&samples>500);
 assert.ok(html.includes("E.roadsideRanges(r)")&&html.includes("Transverse paver joints")&&html.includes("P-23 bicycle silhouettes"));
 console.log("PASS: "+arterials.length+" arterial cycle sections including default spawn; "+approach.length+" rural approach roads, "+gateways+" villages, "+samples+" left-shoulder samples; bus shelter clearance.");
}

// User regression: release/repress substantially below the sign and brake re-arm.
{
 // Isolate pedal controls from rough surfaces and temporary work-zone limits.
 const r=E.roads.find(r=>r.len>3000&&!r.oneway&&E.R.speedLimit(r.tag,E.vehicle(B))===90&&!r.feature.closed&&!r.station&&!r.feature.parking&&!E.hazards.some(h=>h.r===r&&h.d>250&&h.d<1400)&&!E.workZones.some(z=>z.r===r));
 for(const initial of [8,15,24.95]){
  const q=E.fresh(B);Object.assign(q,E.lane(r,1,300));q.a=r.a;q.v=initial;
  for(let i=0;i<10;i++)E.step(q,{gas:true},.025,false);
  assert.ok(q.gasReady&&!q.gasManual);
  for(let i=0;i<20;i++)E.step(q,{},.025,false);
  E.step(q,{gas:true},.025,false);assert.ok(q.gasManual,"second press below sign must unlock");
  for(let i=0;i<420;i++)E.step(q,{gas:true},.025,false);
  assert.ok(q.v>25.2,"manual gas actually exceeds sign");
  E.step(q,{gas:true,brake:true},.025,false);assert.ok(!q.gasManual&&!q.gasReady);
  for(let i=0;i<650;i++)E.step(q,{gas:true},.025,false);
  assert.ok(Math.abs(q.v-25)<1e-7&&!q.gasManual,"brake restores sign cap");
 }
}
{
 const savedNav=nav.maxTouchPoints;nav.maxTouchPoints=5;
 const original=E.step,samples=[],signals=[],originalSignal=E.signal;
 E.step=(g,k,dt,...rest)=>{samples.push({g,k:{...k},before:g.v});return original(g,k,dt,false);};
 E.signal=(g,d)=>{signals.push(d);return originalSignal(g,d);};
 startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
 messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
 doc.getElementById("road-quiz-0").onclick();
 const sr=controls.find(b=>b.dataset.signal==="1");
 const lookup=new Map([[15,gas],[220,right],[160,left],[230,sr]]);
 doc.elementFromPoint=(x,y)=>lookup.get(x)||null;
 const f=(identifier,x,target=gas)=>({identifier,clientX:x,clientY:50,target});
 const ev=(changed,touches)=>({target:gas,changedTouches:changed,touches,preventDefault(){}});
 const pe=(pointerId,x)=>({target:gas,pointerId,pointerType:"touch",button:0,clientX:x,clientY:50,preventDefault(){}});
 const foot=f(701,15),turn=f(702,220),signal=f(703,230);
 nextFrame(100);
 documentHandlers.pointerdown(pe(901,15));documentHandlers.touchstart(ev([foot],[foot]));
 documentHandlers.pointerdown(pe(902,220));documentHandlers.touchstart(ev([turn],[foot,turn]));
 documentHandlers.pointerdown(pe(903,230));documentHandlers.touchstart(ev([signal],[foot,turn,signal]));
 nextFrame(150);
 assert.ok(samples[0]?.k.gas&&samples[0]?.k.right&&samples[0]?.k.touchSteerStart,"retargeted second finger on first step");
 assert.equal(signals.length,1);
 documentHandlers.pointercancel(pe(902,220));
 nextFrame(200);assert.ok(samples.at(-1).k.right&&samples.at(-1).k.gas,"paired touch survives pointer cancellation");
 documentHandlers.pointerup(pe(901,15));documentHandlers.touchend(ev([turn,signal],[]));
 samples.length=0;nextFrame(350);assert.ok(samples.length&&samples.every(s=>!s.k.gas),"normal pointerup releases paired accelerator");
 const q=samples.at(-1).g,r=E.locate(q.x,q.y,q.a).r;q.v=9;q.gasLimit=E.R.speedLimit(r.tag,E.vehicle(q.index));q.gasReady=false;q.gasHeld=false;
 const second=f(704,15);documentHandlers.pointerdown(pe(904,15));documentHandlers.touchstart(ev([second],[second]));nextFrame(400);
 assert.ok(q.gasReady&&!q.gasManual);
 documentHandlers.pointerup(pe(904,15));
 const third=f(705,15);documentHandlers.pointerdown(pe(905,15));documentHandlers.touchstart(ev([third],[third]));nextFrame(450);
 assert.ok(q.gasManual,"release and re-press between frames unlocks below cap");
 const steer=f(706,160);documentHandlers.touchstart(ev([steer],[third,steer]));samples.length=0;nextFrame(500);
 assert.ok(samples[0]?.k.gas&&samples[0]?.k.left);
 documentHandlers.touchend(ev([steer],[third]));documentHandlers.touchend(ev([third],[]));nextFrame(650);
 assert.ok(!q.gasManual);
 // Both orders of lifting two fingers after a single 25 ms step must
 // produce the same short correction without replaying the accelerator.
 for(const pedalFirst of [true,false]){
  const t=pedalFirst?650:900;
  q.v=8/3.6;q.steering=0;q.touchTurn=0;
  documentHandlers.touchstart(ev([foot],[foot]));nextFrame(t+75);
  samples.length=0;const a=q.a;
  documentHandlers.touchstart(ev([turn],[foot,turn]));nextFrame(t+100);
  assert.equal(samples.length,1);
  documentHandlers.touchend(ev(pedalFirst?[foot,turn]:[turn,foot],[]));nextFrame(t+250);
  assert.equal(samples.filter(s=>s.k.right).length,2,"50 ms moving steering correction");
  assert.ok(samples[0].k.right&&samples[1].k.right&&samples.slice(1).every(s=>!s.k.gas));
  assert.ok(E.ang(q.a-a)>.003,"short right press must turn in either release order");
 }
 console.log("PASS: brief two-finger steering and accelerator release in both orders.");
 delete doc.elementFromPoint;E.step=original;E.signal=originalSignal;nav.maxTouchPoints=savedNav;
}
console.log("PASS: coordinate hit-testing of retargeted iOS multi-touch, document capture, pointerup without touchend, sub-frame release/repress below cap, acceleration and brake re-arm.");


 // Larger independent targets and recovery of a touch in a grid gutter.
 {
  assert.ok(html.includes("grid-template-rows:55.2px 55.2px"));
  assert.ok(html.includes("grid-template-rows:43.7px 43.7px"));
  assert.ok(html.includes("grid-template-columns:1.288fr .616fr .616fr 1.15fr 1.15fr"));
  assert.ok(html.includes("max-width:552px"));
  const savedNav=nav.maxTouchPoints;nav.maxTouchPoints=5;
  const original=E.step,originalSignal=E.signal,samples=[],signals=[];
  E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,false);};
  E.signal=(g,d)=>{signals.push(d);return originalSignal(g,d);};
  startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
  messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
  doc.getElementById("road-quiz-0").onclick();
  const panel={},sr=controls.find(b=>b.dataset.signal==="1"),oldRects=controls.map(b=>b.getBoundingClientRect);
  for(const [i,b] of controls.entries()){b.parentElement=panel;b.getBoundingClientRect=()=>({left:1000+i*80,right:1070+i*80,top:100,bottom:150});}
  gas.getBoundingClientRect=()=>({left:0,right:90,top:100,bottom:150});
  right.getBoundingClientRect=()=>({left:220,right:290,top:100,bottom:150});
  sr.getBoundingClientRect=()=>({left:220,right:290,top:155,bottom:205});
  doc.elementFromPoint=(x,y)=>x===45?gas:x===255&&y===125?right:y>=100&&y<=205?panel:{};
  const pe=(pointerId,x,y)=>({target:panel,pointerId,pointerType:"touch",button:0,buttons:1,pressure:.5,clientX:x,clientY:y,preventDefault(){}});
  nextFrame(100);
  documentHandlers.pointerdown(pe(8501,45,125));
  documentHandlers.pointerdown(pe(8502,218,125));
  documentHandlers.pointerdown(pe(8503,218,180));
  nextFrame(150);
  assert.ok(samples[0]?.gas&&samples[0]?.right,"first gutter touch steers with gas held");
  assert.equal(signals.length,1,"gutter indicator responds once");
  documentHandlers.pointerup(pe(8502,218,125));documentHandlers.pointerup(pe(8503,218,180));
  nextFrame(200);nextFrame(250);samples.length=0;
  documentHandlers.pointerdown(pe(8504,200,90));
  documentHandlers.pointermove(pe(8504,255,125));
  nextFrame(300);
  assert.ok(samples[0]?.gas&&samples[0]?.right,"pointer-only first drag is acquired without lifting gas");
  documentHandlers.pointerup(pe(8504,255,125));documentHandlers.pointerup(pe(8501,45,125));
  samples.length=0;nextFrame(350);nextFrame(400);
  assert.ok(samples.length&&samples.every(k=>!k.gas&&!k.right),"no stuck input after recovery");
  for(const [i,b] of controls.entries()){delete b.parentElement;b.getBoundingClientRect=oldRects[i];}
  delete doc.elementFromPoint;E.step=original;E.signal=originalSignal;nav.maxTouchPoints=savedNav;
 }
 console.log("PASS: enlarged independent controls, first gutter press, pointer-only contact recovery and release.");

// Profile-start quiz, shuffled choices, persisted history, red-light visit and points.
{
 const g=E.fresh(B),base=g.bank;
 assert.ok(E.offerRoadQuiz(g,"start",()=>.1));const q=E.roadQuizQuestion(g);
 assert.equal(q.options.length,3);assert.ok(q.law&&q.explanation);
 assert.equal(E.answerRoadQuiz(g,q.correct).delta,5);assert.equal(g.bank,base+5);
 assert.equal(E.answerRoadQuiz(g,q.correct),null);assert.equal(g.bank,base+5);
 assert.ok(E.offerRoadQuiz(g,"start",()=>.1));const q2=E.roadQuizQuestion(g);
 assert.ok(q2.text!==q.text);assert.equal(E.answerRoadQuiz(g,(q2.correct+1)%3).delta,-1);assert.equal(g.bank,base+4);
 assert.ok(E.offerRoadQuiz(g,"start",()=>.2));const saved=JSON.parse(JSON.stringify(g)),restored=E.fresh(B,false,"city",g.bank);
 E.restoreRoadQuiz(restored,saved);assert.equal(E.roadQuizQuestion(restored).text,E.roadQuizQuestion(g).text);assert.equal(restored.roadQuizSeen.length,g.roadQuizSeen.length);
 E.answerRoadQuiz(g,E.roadQuizQuestion(g).correct);
 const r=E.roads.find(r=>r.len>80&&E.rule(r,1)==="light"),node=E.direct(r,1).to,stop=E.approachStopDistance(r,1);
 Object.assign(g,E.lane(r,1,r.len-stop-5));g.a=r.a;g.v=0;
 let red=0;while(E.light(node,red,r)!=="red")red++;
 g.worldT=red;
 for(let i=0;i<20;i++)E.roadQuizTick(g,.05,()=>.2);
 assert.equal(E.roadQuizQuestion(g).kind,"red");const b=g.bank;
 assert.equal(E.answerRoadQuiz(g,E.roadQuizQuestion(g).correct).delta,5);
 for(let i=0;i<60;i++)E.roadQuizTick(g,.05);
 assert.equal(E.roadQuizQuestion(g),null);assert.equal(g.bank,b+5);
 Object.assign(g,E.lane(r,1,r.len-70));E.roadQuizTick(g,.05);
 Object.assign(g,E.lane(r,1,r.len-stop-5));g.worldT=red;
 for(let i=0;i<20;i++)E.roadQuizTick(g,.05,()=>.3);
 assert.equal(E.roadQuizQuestion(g).kind,"red");
 while(E.light(node,g.worldT,r)==="red")g.worldT++;
 E.roadQuizTick(g,.05);assert.equal(E.roadQuizQuestion(g),null);assert.equal(g.bank,b+5);
 assert.equal(g.legalPoints??0,0);assert.equal(g.earned,0);
}
{
 const original=E.step,samples=[];
 E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,false);};
 startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
 messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
 assert.equal(doc.getElementById("road-quiz").hidden,false);
 assert.ok(controls.every(b=>b.disabled));
 nextFrame(100);pointer(gas,"pointerdown",8301);nextFrame(150);assert.equal(samples.length,0,"start question prevents departure");
 doc.getElementById("road-quiz-0").onclick();
 assert.equal(doc.getElementById("road-quiz").hidden,true);assert.ok(controls.every(b=>!b.disabled));
 const saved=posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot;assert.ok(saved.bank===5||saved.bank===-1);
 doc.getElementById("road-quiz-0").onclick();assert.equal(posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot.bank,saved.bank);
 pointer(gas,"pointerdown",8302);nextFrame(200);assert.ok(samples.some(k=>k.gas));pointer(gas,"pointerup",8302);
 E.step=original;
}
console.log("PASS: three shuffled choices, start lock, +5/-1 training bank, persisted history, one red question per visit and automatic expiry.");

// Warning sign distances measured after final placement, and wildlife/livestock.
{
 let checked=0;
 for(const s of E.signs.filter(s=>s.code.startsWith("A-"))){
  const range=E.warningRange(s.r,s.dir,s.code),delta=E.warningTarget(s)-s.distance;
  assert.ok(delta>=range.min-1e-7&&delta<=range.max+1e-7&&delta>0,s.code+" "+s.r.id+" "+delta);
  assert.ok(Math.abs(s.warningMetres-delta)<1e-7);checked++;
 }
 const animals=E.hazards.filter(h=>h.type==="wildlife"),wild=animals.filter(h=>!h.domestic),farm=animals.filter(h=>h.domestic);
 assert.ok(wild.length>=24&&farm.length>=10);
 for(const species of ["moose","deer","roe","boar","cow","sheep"])assert.ok(animals.some(h=>h.species===species));
 for(const a of animals){
  const signs=E.signs.filter(s=>s.value?.hazard===a.id&&s.code===(a.domestic?"A-18a":"A-18b"));
  assert.equal(signs.length,2);assert.ok(signs.every(s=>s.r===a.r));
  let moving=0,crossing=0,last=null;
  for(let i=0;i<=a.period*20;i++){const p=E.wildlife(a,i/20);if(last)assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<=.301+1e-6,"animal teleported");if(p.v>0)moving++;if(p.crossing)crossing++;last=p;}
  assert.ok(moving>20&&crossing>10);
 }
 assert.ok(E.signCoverage()["A-18a"].sites>=10);
 assert.ok(html.includes('code==="A-18a"')&&html.includes('function animalMesh(')&&html.includes('moose:[1.93'));
 console.log("PASS: "+checked+" warning signs within statutory distances; "+wild.length+" wild and "+farm.length+" livestock crossing sites, continuous motion and real sign association.");
}

// One shared training centre, separate drivable pads for all 16 licence categories.
{
 const cats=[...new Set(E.R.vehicles.map(v=>v.cat))],pads=E.practicePads;
 assert.equal(pads.length,16);assert.equal(new Set(pads.map(p=>p.cat)).size,cats.length);
 assert.equal(E.urbanSites.filter(s=>s.kind==="maneuver").length,1);
 for(const p of pads){
  assert.ok(cats.includes(p.cat));assert.ok(p.road!==null&&E.roads[p.road].feature.practicePad===p.id);
  for(const q of pads.filter(q=>q!==p))assert.ok(p.x+p.w<=q.x||q.x+q.w<=p.x||p.y+p.h<=q.y||q.y+q.h<=p.y);
  for(const task of p.exercises){assert.ok(task.forward.length>=3);for(const point of [...task.lines.flat(),...task.posts,...task.forward])assert.equal(E.practicePadAt(point.x,point.y)?.id,p.id,"geometry must be on its own asphalt "+p.cat+" "+task.id);}
  for(const index of E.R.vehicles.map((v,i)=>v.cat===p.cat?i:-1).filter(i=>i>=0)){
   const g=E.fresh(index),loc=E.locate(g.x,g.y,g.a),target=E.gpsSiteTarget(E.practiceSite.id,index);
   assert.ok(target&&target.road===p.road&&E.gpsPlan(loc,target,index),p.cat);
   assert.ok(E.gpsPlan({r:E.roads[p.road],dir:-1,u:9},E.gpsTarget(g.x,g.y,index),index),"return "+p.cat);
   Object.assign(g,{x:p.x+10,y:p.y+10,a:0,v:0});assert.equal(E.locate(g.x,g.y,g.a).r.id,p.road);assert.ok(E.practiceGuide(g)?.task);
   E.step(g,{gas:true},.025,false);assert.ok(!g.off&&!g.done);
  }
 }
 const car=E.practicePadFor(B),arc=car.exercises[0];assert.equal(arc.dim.b,3);assert.equal(arc.dim.R,6);assert.equal(arc.dim.a,30.5);
 const bike=pads.find(p=>p.cat==="A");assert.equal(bike.exercises.length,6);assert.equal(bike.exercises[0].posts.length,10);assert.ok(bike.exercises.some(t=>t.id==="hill")&&bike.exercises.some(t=>t.id==="brake"));
 const ce=pads.find(p=>p.cat==="C+E");assert.equal(ce.exercises[0].dim.r,18);assert.equal(ce.exercises[0].dim.g,5);
 const q=E.fresh(B);Object.assign(q,{x:arc.start.x,y:arc.start.y,a:0,v:0});
 assert.equal(E.practiceGuide(q).phase,"forward");
 for(const pt of arc.forward){Object.assign(q,pt);q.v=1;E.practiceGuide(q);}q.v=0;assert.equal(E.practiceGuide(q).phase,"reverse");
 for(const pt of arc.forward.slice().reverse()){Object.assign(q,pt);q.v=-1;E.practiceGuide(q);}q.v=0;assert.equal(E.practiceGuide(q).phase,"complete");
 Object.assign(q,{x:bike.cx,y:bike.y+10});assert.ok(E.practiceGuide(q).wrong);
 assert.ok(html.includes("groundFont")&&html.includes("E.practicePads")&&html.includes("function cyclist("));
 const now=new Date(2026,11,2,14,0,0).getTime()/1000;assert.equal(E.cycleColumnAt(now-.1).length,0);assert.equal(E.cycleColumnAt(now).length,12);assert.equal(E.cycleColumnAt(now+1800).length,0);
 const a=E.cycleColumnAt(now+20),b=E.cycleColumnAt(now+21);assert.equal(new Set(a.map(n=>n.id)).size,12);
 for(let i=0;i<a.length;i++){assert.ok(Math.abs(b[i].d-a[i].d-5)<1e-7);if(i)assert.ok(Math.abs(a[i-1].d-a[i].d-12)<1e-7);}
 const r=E.roads[E.cycleColumn.road],g=E.fresh(B);Object.assign(g,E.lane(r,1,20));g.a=r.a;g.worldT=now+1;E.syncCycleColumn(g);assert.ok(g.traffic.filter(n=>n.column).length>=10);const count=g.traffic.length;E.syncCycleColumn(g);assert.equal(g.traffic.length,count);
 console.log("PASS: all 16 adjacent drivable category pads, category-specific GPS both ways, reference arc/slalom/parking geometry, forward/reverse guidance, actual scheduled 12-member cycling column.");
}

// Real size sign faces and separated opposing bicycle posts.
{
 for(const r of E.roads.filter(r=>E.roadsideProfile(r)?.cycle)){
  const a=E.signs.filter(s=>s.r===r&&s.cycleTrack);
  for(const x of a)for(const y of a.filter(y=>y.dir!==x.dir))assert.ok(Math.hypot(x.x-y.x,x.y-y.y)>2,"coincident cycle boards");
 }

 const g=E.fresh(B),cam=E.cameraView(g.x,g.y,g.a,390,510,4.5);
 for(const s of E.signsNear(g.x,g.y,80))assert.ok(Math.abs(E.signFacePixels(s,cam)/cam.scaleAt(s.x,s.y)-32*E.signWorldUnit(s))<1e-9);
 const r=E.roads.find(r=>r.len>80&&E.rule(r,1)==="light"),node=E.direct(r,1).to,stop=E.approachStopDistance(r,1);
 Object.assign(g,E.lane(r,1,r.len-stop+1.4));g.a=r.a;g.v=0;
 let time=0;while(E.light(node,time,r)!=="red")time++;g.worldT=time;
 for(let i=0;i<7;i++)E.roadQuizTick(g,.05,()=>.2);
 assert.equal(E.roadQuizQuestion(g).kind,"red");
}
{
 const g=E.fresh(B),r=E.locate(g.x,g.y,g.a).r;
 g.gasTapOverride=true;E.step(g,{gas:true},.025,false);
 assert.ok(g.gasManual&&g.v>0&&!g.gasTapOverride,"double-tap unlocks from standstill");
 for(let i=0;i<20;i++)E.step(g,{gas:true},.025,false);assert.ok(g.gasManual);
 E.step(g,{gas:true,brake:true},.025,false);assert.ok(!g.gasManual);
}
console.log("PASS: separated cycle signs, reduced sign scale, parked red-light trigger and double-tap acceleration from standstill.");

// Correct 3/3 retains progress when the first recovery lane position is occupied.
{
 const r=E.roads.find(r=>r.len>1800&&!r.oneway&&!r.feature.closed&&!r.station&&!r.feature.parking),q=E.fresh(B);
 Object.assign(q,E.lane(r,1,300));q.a=r.a;q.bank=73;q.dist=23456;q.fuel=31;q.earned=100;
 const safe={x:q.x,y:q.y,a:q.a};assert.ok(E.startAccident(q,safe,()=>0));
 for(let i=0;i<3;i++){assert.ok(E.answerAccident(q,q.accident.orders[i].indexOf(0)));assert.ok(E.nextAccidentQuestion(q));}
 const blocker={id:"block-recovery",kind:"car",road:r.id,dir:1,d:288,v:0,lateral:r.width*.25,crashed:true};
 q.traffic=[blocker];E.tickAccident(q,5);
 assert.ok(!q.accident&&!q.done,"correct answers must resume despite occupied first position");
 assert.equal(q.bank,88);assert.equal(q.dist,23456);assert.equal(q.fuel,31);assert.equal(q.earned,100);
 assert.ok(Math.hypot(q.x-E.npcPoint(blocker).x,q.y-E.npcPoint(blocker).y)>8);
 const blocked=E.fresh(B);Object.assign(blocked,E.lane(r,1,300));blocked.a=r.a;
 assert.ok(E.startAccident(blocked,{x:blocked.x,y:blocked.y,a:blocked.a},()=>0));
 for(let i=0;i<3;i++){assert.ok(E.answerAccident(blocked,blocked.accident.orders[i].indexOf(0)));assert.ok(E.nextAccidentQuestion(blocked));}
 blocked.traffic=Array.from({length:51},(_,i)=>({id:"queue-"+i,kind:"car",road:r.id,dir:1,d:175+i*5,v:0,lateral:r.width*.25,crashed:true}));
 E.tickAccident(blocked,5);assert.ok(!blocked.done,"blocked rescue handover cannot end a successful drive");
 blocked.traffic=[];E.tickAccident(blocked,.1);assert.ok(!blocked.accident&&!blocked.done);
}
console.log("PASS: successful 3/3 waits or finds another nearby legal lane, retains trip/fuel/points and never resets for occupied recovery.");

 // All possible results of three first-aid questions, including a blocked lane.
 {
  const r=E.roads.find(r=>r.len>1800&&!r.oneway&&!r.feature.closed&&!r.station&&!r.feature.parking);
  for(let mask=0;mask<8;mask++){
   const g=E.fresh(B);Object.assign(g,E.lane(r,1,300));g.a=r.a;g.dist=12450;g.fuel=32;g.earned=50;g.bank=80;
   assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.31));let expected=80;
   for(let i=0;i<3;i++){
    const correct=!!(mask&(1<<i)),choice=g.accident.orders[i].indexOf(correct?0:1);
    expected+=correct?5:-1;assert.equal(E.answerAccident(g,choice),correct);assert.equal(g.bank,expected);
    E.answerAccident(g,choice);assert.equal(g.bank,expected,"no double score");
    assert.ok(E.nextAccidentQuestion(g));assert.ok(!g.done);
   }
   assert.equal(g.accident.phase,"departure");
   g.traffic=Array.from({length:51},(_,i)=>({id:"quiz-block-"+i,kind:"car",road:r.id,dir:1,d:175+i*5,v:0,lateral:r.width*.25,crashed:true}));
   const pose=[g.x,g.y,g.a],queue=g.traffic.slice();E.tickAccident(g,4.99);assert.ok(E.accidentActive(g));E.tickAccident(g,.011);assert.ok(!g.done&&!g.accident);assert.deepEqual([g.x,g.y,g.a],pose);assert.deepEqual(g.traffic,queue);assert.ok(g.handoverContacts.length);
   assert.equal(g.dist,12450);assert.equal(g.fuel,32);assert.equal(g.bank,expected);
   const restored=E.fresh(B);Object.assign(restored,JSON.parse(JSON.stringify(g)));restored.traffic=[];E.restoreAccidentQuiz(restored);
   E.tickAccident(restored,.1);assert.ok(!restored.done&&!restored.accident);assert.equal(restored.dist,12450);assert.equal(restored.fuel,32);assert.equal(restored.bank,expected);
  }
  const old=E.fresh(B);E.startAccident(old,{x:old.x,y:old.y,a:old.a},()=>0);old.accident.phase="failed";old.done=true;E.restoreAccidentQuiz(old);assert.ok(E.accidentQuestion(old)&&!old.done);
  assert.ok(!html.includes("3/3 poprawne.")&&!html.includes(':"Zakończ przejazd"'));
  console.log("PASS: all eight answer patterns, exact +5/-1, no duplicate award, waiting/recovery and saved-trip continuation.");
 }

 // Projected sign faces are non-overlapping on mobile and desktop views.
 {
  const r=E.roads.find(r=>r.name==="Droga Regionalna 1"&&r.urban&&r.len>65);
  assert.ok(r);let tested=0;
  for(const dir of [1,-1])for(const at of [8,18,35,65])for(const [w,h,z] of [[390,510,5],[852,330,4],[1280,720,6]]){
   const p=E.lane(r,dir,Math.min(r.len-1,at)),a=E.direct(r,dir).a,cam=E.cameraView(p.x,p.y,a,w,h,z),near=E.signsNear(cam.x,cam.y,80).filter(s=>Math.hypot(s.x-cam.x,s.y-cam.y)<80),laid=E.signBoardLayout(near,cam,a,true,{r,dir});
   for(const x of laid){assert.ok(x.size>0&&[x.x,x.y,x.hx,x.hy,x.vx,x.vy].every(Number.isFinite));assert.ok(Math.abs(x.size/cam.scaleAt(x.s.x,x.s.y)-32*E.signWorldUnit(x.s))<1e-9);}
   assert.ok(laid.every(x=>x.box.right>=0&&x.box.left<=w&&x.box.bottom>=0&&x.box.top<=h));tested++;
  }
  assert.ok(html.includes("E.signBoardLayout("));console.log("PASS: "+tested+" urban camera views with metre-scale sign faces.");
 }

// The 12 new roundabouts are reachable three-arm junctions; dead ends have
// either a genuine connection to the next street or a drivable turning loop.
{
 const origin=E.fresh(B),loc=E.locate(origin.x,origin.y,origin.a),rings=E.roundabouts.filter(q=>q.id>=12&&q.id<24);
 assert.equal(rings.length,12);
 for(const q of rings){
  const edges=E.roads.filter(r=>r.name===q.name);
  assert.equal(edges.length,16);
  const arms=[...new Set(edges.flatMap(r=>[r.A,r.B]))].filter(n=>n.edges.some(r=>!r.feature.roundabout));
  assert.equal(arms.length,3);
  for(const n of arms){
   const arm=n.edges.find(r=>!r.feature.roundabout),dir=arm.B===n?1:-1;
   assert.equal(E.rule(arm,dir),"yield");
   assert.ok(E.signs.some(s=>s.r===arm&&s.dir===dir&&s.code==="A-7"));
   assert.ok(E.signs.some(s=>s.r===arm&&s.dir===dir&&s.code==="C-12"));
  }
  const target=E.gpsRoadTarget(q.name,loc,B);assert.ok(target&&E.gpsPlan(loc,target,B));
  assert.ok(E.gpsPlan({r:E.roads[target.road],dir:1,u:target.u},E.gpsTarget(origin.x,origin.y,B),B));
 }
 assert.equal(E.nodes.filter(n=>n.edges.length===1&&!Number.isInteger(n.edges[0].feature.practicePad)&&!n.edges[0].feature.homeDrive).length,0);
 assert.equal(E.roads.filter(r=>r.feature.turnaround).length,120);
 assert.equal(E.signCoverage()["D-4a"].sites,10);
 let checked=0,clipped=0;
 for(const r of E.roads){
  const f=E.roadsideProfile(r);if(!f||!f.sidewalk)continue;
  for(const range of E.roadsideRanges(r))for(const [off,width] of [[f.walkOffset,f.walkWidth],[-f.walkOffset,f.walkWidth],...(f.cycle?[[f.cycleOffset,f.cycleWidth]]:[])]){
   const sections=E.roadsideClearRanges(r,off,width,range.start,range.end);
   assert.ok(sections.reduce((sum,s)=>sum+s.end-s.start,0)<=range.end-range.start+1e-6);
   if(sections.reduce((sum,s)=>sum+s.end-s.start,0)<range.end-range.start-.2)clipped++;
   for(const s of sections)for(const u of [s.start+.01,(s.start+s.end)/2,s.end-.01]){
    if(u<s.start||u>s.end)continue;
    for(const v of [-width/2,0,width/2]){
     const p=E.lane(r,1,u,off+v);
     for(const o of E.roadsNear(p.x,p.y,20))if(o!==r){const q=E.projection(o,p.x,p.y);assert.ok(q.t<0||q.t>o.len||Math.abs(q.side)>=o.width/2-1e-5,"sidewalk/cycle ribbon overlaps carriageway "+r.id+"/"+o.id);}
     checked++;
    }
   }
  }
 }
 assert.ok(clipped>30&&checked>1000);
 assert.ok(html.includes("E.roadsideClearRanges(")&&html.includes("map(q=>q.name)"));
 console.log("PASS: 72 connected roundabouts, two through links, ten turning loops, "+clipped+" clipped roadside strips and "+checked+" geometry samples.");
}

// Player remains on the ring with released steering, and manual input wins.
{
 for(const ring of E.roundabouts){
  const r=E.roads.find(r=>r.feature.roundabout&&r.name===ring.name),g=E.fresh(B),p=E.ringPose(r,r.len*.5);
  Object.assign(g,p);g.v=5;g.signal=0;
  for(let i=0;i<480;i++){
   const x=g.x,y=g.y;E.step(g,{gas:true},.025,false);
   assert.ok(Math.hypot(g.x-x,g.y-y)<=Math.abs(g.v)*.025+1e-6,"ring assist never teleports");
   assert.ok(Math.abs(Math.hypot(g.x-ring.x,g.y-ring.y)-ring.r)<r.width/2-.3,"ring assist stays on roundabout "+ring.id);
  }
  const a=g.a;E.step(g,{gas:true,right:true,touchSteerStart:true},.025,false);
  assert.ok(E.ang(g.a-a)>0,"manual steering has priority");
 }
 console.log("PASS: player drives all 72 rings with gentle assistance, no teleport or manual lock.");
}

// Midblock property entrances: true orthogonal graph joints, not corner spokes.
{
 assert.equal(E.accessChanges.length,216);
 for(const c of E.accessChanges){
  const r=E.roads[c.road],n=E.nodes[c.node],old=E.nodes[c.oldNode];
  assert.ok(!old.edges.includes(r)&&n.edges.includes(r));
  assert.ok(Math.hypot(n.x-old.x,n.y-old.y)>=25);
  const street=n.edges.filter(s=>s!==r&&!s.feature.parking);
  assert.equal(street.length,2);
  for(const s of street)assert.ok(Math.abs(r.dx*s.dx+r.dy*s.dy)<.001);
  const p=E.lane(r,1,r.len*.5),l=E.locate(p.x,p.y,r.a);
  assert.ok(l?.r===r);
 }
 console.log("PASS: 216 relocated perpendicular entrances; original road IDs retained.");
}

 // Slide a held finger between steering buttons or from gas to brake:
 // both streams must transfer ownership, not leave the previous key held.
 {
  const savedNav=nav.maxTouchPoints;nav.maxTouchPoints=5;
  const original=E.step,originalSignal=E.signal,samples=[],signals=[];
  E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,false);};
  E.signal=(g,d)=>{signals.push(d);return originalSignal(g,d);};
  startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
  messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
  doc.getElementById("road-quiz-0").onclick();
  const brake=controls.find(b=>b.dataset.key==="brake"),hard=controls.find(b=>b.dataset.key==="handbrake"),sr=controls.find(b=>b.dataset.signal==="1");
  const lookup=new Map([[15,gas],[30,brake],[45,hard],[160,left],[220,right],[230,sr]]);
  doc.elementFromPoint=x=>lookup.get(x)||null;
  const touch=(identifier,x,target=gas)=>({identifier,clientX:x,clientY:50,target});
  const ev=(changed,touches)=>({target:gas,changedTouches:changed,touches,preventDefault(){}});
  const pe=(pointerId,x)=>({target:gas,pointerId,pointerType:"touch",button:0,buttons:1,pressure:.5,clientX:x,clientY:50,preventDefault(){}});
  const foot=touch(9001,15),steer=touch(9002,160);
  nextFrame(100);documentHandlers.pointerdown(pe(9101,15));documentHandlers.touchstart(ev([foot],[foot]));
  documentHandlers.pointerdown(pe(9102,160));documentHandlers.touchstart(ev([steer],[foot,steer]));nextFrame(150);
  assert.ok(samples.at(-1).gas&&samples.at(-1).left);
  // Retargeted movement still has the original Touch.target.
  const turn=touch(9002,220);
  documentHandlers.pointermove(pe(9102,220));documentHandlers.touchmove(ev([turn],[foot,turn]));
  samples.length=0;nextFrame(200);
  assert.ok(samples.length&&samples.every(k=>k.gas&&k.right&&!k.left),"drag steering must switch without lifting the gas");
  // Sliding over the indicator must not accidentally signal or replace steering.
  documentHandlers.touchmove(ev([touch(9002,230)],[foot,touch(9002,230)]));
  nextFrame(250);assert.equal(signals.length,0);assert.ok(samples.at(-1).right);
  // The other finger can move directly from acceleration to strong braking.
  const stop=touch(9001,45);
  documentHandlers.touchmove(ev([stop],[stop,turn]));documentHandlers.pointermove(pe(9101,45));
  samples.length=0;nextFrame(300);
  assert.ok(samples.length&&samples.every(k=>k.handbrake&&!k.gas&&k.right),"gas must not remain held while sliding onto brake");
  // Release a paired moved finger outside the controls. Only its action ends.
  documentHandlers.pointerup(pe(9101,1000));documentHandlers.touchend(ev([stop],[turn]));
  samples.length=0;nextFrame(350);
  assert.ok(samples.length&&samples.every(k=>!k.handbrake&&!k.gas&&k.right));
  documentHandlers.touchend(ev([turn],[]));documentHandlers.pointerup(pe(9102,1000));
  samples.length=0;nextFrame(400);nextFrame(450);
  assert.ok(samples.length&&samples.every(k=>!k.left&&!k.right&&!k.gas&&!k.handbrake),"all transferred contacts release");
  // Pointer-only fallback and native-only transfer both work independently.
  documentHandlers.pointerdown(pe(9103,15));documentHandlers.pointerdown(pe(9104,160));nextFrame(500);
  documentHandlers.pointermove(pe(9104,220));samples.length=0;nextFrame(550);
  assert.ok(samples.length&&samples.every(k=>k.gas&&k.right&&!k.left));
  documentHandlers.pointerup(pe(9104,220));documentHandlers.pointerup(pe(9103,15));
  const a=touch(9003,15),b=touch(9004,160);documentHandlers.touchstart(ev([a,b],[a,b]));nextFrame(600);
  const c=touch(9004,220);documentHandlers.touchmove(ev([c],[a,c]));samples.length=0;nextFrame(650);
  assert.ok(samples.length&&samples.every(k=>k.gas&&k.right&&!k.left));
  documentHandlers.touchend(ev([a,c],[]));nextFrame(700);
  delete doc.elementFromPoint;E.step=original;E.signal=originalSignal;nav.maxTouchPoints=savedNav;
 }
 console.log("PASS: paired, pointer-only and native-only held-finger steering/pedal transfers; no stuck gas or accidental signals.");

 // Actual 3D camera: rigid sign geometry does not jump in size at an oblique
 // bearing, and every projected vertex is clipped before perspective division.
 {
  const chase=new Function(html.slice(html.indexOf(" function chaseCamera("),html.indexOf(" function draw(elapsed"))+";return chaseCamera;")();
  let checked=0;
  for(const [w,h] of [[390,760],[852,330],[1280,760]])for(const level of [0,2,4])for(const a of [0,.6,1.3,Math.PI/2,Math.PI]){
   let last=Infinity;
   for(const x of [10,15,25,40,70,120]){
    const s={x,y:0,heading:a,code:"B-20"},cam=chase(0,0,0,w,h,level,{length:4.4,width:1.8,height:1.5},1,w<500),m=E.signWorldUnit(s);
    const mesh=E.planarArtMesh(cam,(u,v)=>[x-Math.sin(a)*(u-.5)*38*m,Math.cos(a)*(u-.5)*38*m,2.2+(.5-v)*38*m]);
    if(!mesh)continue;const pts=mesh.affine||mesh.triangles.flat(),span=Math.max(...pts.map(p=>p.y))-Math.min(...pts.map(p=>p.y));
    assert.ok(pts.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.d>=cam.near-1e-6));
    assert.ok(span<=last+1,"fixed sign must shrink when moving farther away");last=span;checked++;
   }
  }
  assert.ok(checked>=200);
  const cam=chase(0,0,0,1280,760,4,{length:4.4,width:1.8,height:1.5},1,false);
  for(let x=cam.eye.x-4;x<cam.eye.x+10;x+=.25){
   const mesh=E.planarArtMesh(cam,(u,v)=>[x+(u-.5)*4,(u-.5)*2,2+(.5-v)*2]);
   if(mesh)assert.ok((mesh.affine||mesh.triangles.flat()).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.d>=cam.near-1e-6));
  }
  console.log("PASS "+checked+" rigid sign perspective views and near-plane clipping");
 }

 // Physical signs and address plates: screen dimensions follow perspective,
 // front/rear have the same physical dimensions, no fixed-size billboard.
 {
  for(const [w,h] of [[390,155],[390,510],[852,190],[1280,720]])for(const z of [2.4,4.5,7.5]){
   for(const code of ["B-33","B-20","A-7","D-6","C-12","S-1","E-2a"]){
    const s={code,x:80,y:5,value:code==="E-2a"?[{label:"Owidz",km:2,turn:"straight"}]:50,heading:0};
    const far=E.cameraView(0,0,0,w,h,z),near=E.cameraView(65,0,0,w,h,z);
    const metres=32*E.signWorldUnit(s),f=E.signFacePixels(s,far),n=E.signFacePixels(s,near);
    assert.ok(Math.abs(f/far.scaleAt(s.x,s.y)-metres)<1e-9);
    assert.ok(Math.abs(n/near.scaleAt(s.x,s.y)-metres)<1e-9);
    assert.ok(n>f,"sign becomes larger when approaching");
    assert.equal(E.signFacePixels(s,near,false),n,"back has identical physical size");
    const layout=E.signBoardLayout([s,s],near,0,true);
    if(layout.length)assert.equal(layout.length,2,"overlap does not delete a physical sign");
   }
  }
  // Physical plaque face is shared by the main and mirror cameras.
  const start=html.indexOf(" const planarArtCache="),end=html.indexOf(" function signBoardSize(",start);
  assert.ok(start>=0&&end>start);
  const paint=new Function("E",html.slice(start,end)+";return paintHouseAddress;")(E);
  function plate(scale,inside=false){
   const transforms=[],rects=[],labels=[];
   const ctx={save(){},restore(){},transform(...v){transforms.push(v)},fillRect(...v){rects.push(v)},strokeRect(){},fillText(...v){labels.push(v)}};
   paint(ctx,"28A",[0,0],[10,0],4,{eye:{x:5,y:inside?3:-3},project:(x,y,z)=>[-scale*x,-scale*z]},1,color=>color);
   return {transforms,rects,labels};
  }
  const near=plate(100),far=plate(10);
  assert.deepEqual(near.rects[0],[-16,-9,32,18]);assert.deepEqual(far.rects[0],near.rects[0]);
  assert.equal(near.labels.length,1);assert.equal(far.labels.length,1);assert.equal(plate(100,true).rects.length,0);
  assert.ok(Math.abs(near.transforms[0][0]-1)<1e-9&&Math.abs(near.transforms[0][3]-1)<1e-9);
  assert.ok(Math.abs(far.transforms[0][0]-.1)<1e-9&&Math.abs(far.transforms[0][3]-.1)<1e-9);
  assert.ok(html.includes('label("STOP",0,13,"#fff")')&&html.includes('code==="B-33"?19:15'));
  console.log("PASS: fixed world sign dimensions and facade-mounted 32 x 18 cm address plates at multiple distances.");
 }

// User screenshot regression: restored 3/3 with wreck and slow RAF.
{
 const r=E.roads.find(r=>r.len>1800&&!r.oneway&&!r.feature.closed&&!r.station&&!r.feature.parking),g=E.fresh(B);
 Object.assign(g,E.lane(r,1,300));g.a=r.a;g.dist=32100;g.fuel=37;g.bank=80;g.legalPoints=7;g.finesPLN=400;
 const hit={id:"recovery-ui-wreck",kind:"car",road:r.id,dir:1,d:305,v:0};
 g.traffic=[hit];assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.31,hit));
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(i===1?1:0));assert.ok(E.nextAccidentQuestion(g));}
 assert.equal(g.accident.phase,"departure");assert.equal(g.bank,89);
 const snapshot={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:B,bank:g.bank,game:{...g,traffic:[]},zoom:1,shared:true};
 posted.length=0;
 startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
 messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot}});
 assert.equal(doc.getElementById("accident").hidden,false);assert.equal(doc.getElementById("accident").dataset.phase,"departure");
 for(const id of ["aid-0","aid-1","aid-2","aid-question","aid-next","aid-feedback"])assert.ok(doc.getElementById(id).hidden,id+" must not display");
 assert.ok(html.includes("#accident[hidden],#accident [hidden]{display:none!important}"));
 nextFrame(100);nextFrame(1100);assert.ok(!doc.getElementById("accident").hidden);
 assert.ok(doc.getElementById("aid-status").textContent.includes("4 s"));
 nextFrame(5100);assert.ok(doc.getElementById("accident").hidden,"3/3 departure must finish even with multi-second frames");
 assert.ok(controls.every(b=>!b.disabled),"gas and steering unlocked");
 assert.ok(doc.getElementById("road-quiz").hidden,"do not reopen the start quiz after restored accident");
 const saved=posted.filter(m=>m.type==="trenerki-driving-save").at(-1).snapshot;
 assert.equal(saved.game.accident,null);assert.equal(saved.game.dist,32100);assert.equal(saved.game.fuel,37);assert.equal(saved.bank,89);assert.equal(saved.game.legalPoints,7);assert.equal(saved.game.finesPLN,400);
 const samples=[],original=E.step;E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,false);};
 pointer(gas,"pointerdown",9901);nextFrame(5150);pointer(gas,"pointerup",9901);E.step=original;
 assert.ok(samples.some(k=>k.gas),"gas really resumes the same trip");
 const blocked=E.fresh(B);Object.assign(blocked,E.lane(r,1,300));blocked.a=r.a;blocked.dist=25000;blocked.fuel=32;
 E.startAccident(blocked,{x:blocked.x,y:blocked.y,a:blocked.a},()=>0);
 for(let i=0;i<3;i++){E.answerAccident(blocked,blocked.accident.orders[i].indexOf(0));E.nextAccidentQuestion(blocked);}
 blocked.traffic=Array.from({length:51},(_,i)=>({id:"permanent-"+i,kind:"car",road:r.id,dir:1,d:175+i*5,v:0,crashed:true}));
 const pose=[blocked.x,blocked.y,blocked.a],queue=blocked.traffic.slice();E.tickAccident(blocked,5);
 assert.ok(!blocked.accident&&!blocked.done,"persistent local queue must not trap player after 3/3");
 assert.deepEqual([blocked.x,blocked.y,blocked.a],pose);assert.deepEqual(blocked.traffic,queue);
 assert.equal(blocked.dist,25000);assert.equal(blocked.fuel,32);
 console.log("PASS: restored collision, hidden buttons, slow RAF, no repeated quiz, gas resume and persistent queue recovery.");
}

 // Two close contacts on one pedal may arrive in different stream batches.
 // Pair the physical coordinates, not the most recently inserted contact.
 {
  const previous=nav.maxTouchPoints;nav.maxTouchPoints=5;
  const original=E.step,samples=[];E.step=(g,k,dt,...rest)=>{samples.push({...k});return original(g,k,dt,false);};
  startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
  messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
  doc.getElementById("road-quiz-0").onclick();
  const brake=controls.find(b=>b.dataset.key==="brake");
  doc.elementFromPoint=x=>x>=0&&x<50?gas:x>=50&&x<100?brake:null;
  const touch=(identifier,x)=>({identifier,clientX:x,clientY:50,target:gas});
  const te=(changed,touches)=>({target:gas,changedTouches:changed,touches,preventDefault(){}});
  const pe=(pointerId,x)=>({target:gas,pointerId,pointerType:"touch",button:0,buttons:1,pressure:.5,clientX:x,clientY:50,preventDefault(){}});
  const a=touch(9201,10),b=touch(9202,30),moved=touch(9202,75);
  nextFrame(100);
  documentHandlers.pointerdown(pe(9301,10));documentHandlers.pointerdown(pe(9302,30));
  documentHandlers.touchstart(te([a,b],[a,b]));nextFrame(150);
  documentHandlers.pointermove(pe(9302,75));documentHandlers.touchmove(te([moved],[a,moved]));
  samples.length=0;nextFrame(200);
  assert.ok(samples.length&&samples.every(k=>k.gas&&k.brake),"nearby fingers must pair with their own physical contact; one remains on gas");
  documentHandlers.touchend(te([moved],[a]));documentHandlers.pointerup(pe(9302,75));
  samples.length=0;nextFrame(250);
  assert.ok(samples.length&&samples.every(k=>k.gas&&!k.brake),"releasing moved finger must not release original gas");
  documentHandlers.pointerup(pe(9301,10));documentHandlers.touchend(te([a],[]));samples.length=0;nextFrame(300);nextFrame(350);
  assert.ok(samples.length&&samples.every(k=>!k.gas&&!k.brake),"no stuck contacts");
  delete doc.elementFromPoint;E.step=original;nav.maxTouchPoints=previous;
 }
 console.log("PASS: nearest physical pairing of close simultaneous contacts, independent pedal transfer and release.");

// No arbitrary U-turn instructions, map collision avoidance and pinned next action.
{
 const g=E.fresh(B),loc=E.locate(g.x,g.y,g.a);
 const targets=[...E.stations.map(s=>E.gpsTarget(s.x,s.y,B,s.n)),...E.urbanSites.map(s=>E.gpsSiteTarget(s.id,B))].filter(Boolean);
 let checked=0;
 for(const target of targets){const route=E.gpsPlan(loc,target,B);assert.ok(route,target.label);
  for(let i=1;i<route.legs.length;i++){const a=route.legs[i-1],b=route.legs[i],from=E.direct(E.roads[a.road],a.dir),to=E.direct(E.roads[b.road],b.dir);assert.ok(E.gpsTransitionAllowed(from,to),target.label);assert.ok(E.junctionManeuver(from,to)!=="uturn");checked++;}
 }
 const r=E.roads.find(r=>r.len>80&&!r.oneway&&r.urban&&!r.feature.parking&&!r.station);
 const plan=E.gpsPlan({r,dir:1,u:r.len*.8},{road:r.id,u:r.len*.2,label:r.name},B);assert.ok(plan&&plan.legs.length>2);
 assert.ok(!E.gpsTransitionAllowed(E.direct(r,1),E.direct(r,-1)));
 const bend=E.roads.flatMap(r=>[1,-1].filter(d=>E.gpsAllowed(r,d,B)).map(d=>E.direct(r,d))).find(q=>q.to.edges.length===2&&!q.r.feature.roundabout&&q.to.edges.some(r=>r!==q.r&&!r.feature.roundabout&&E.gpsAllowed(r,r.A===q.to?1:-1,B)&&Math.abs(E.ang(E.direct(r,r.A===q.to?1:-1).a-q.a))>.48&&Math.abs(E.ang(E.direct(r,r.A===q.to?1:-1).a-q.a))<1.8));
 assert.ok(bend);const br=bend.to.edges.find(r=>r!==bend.r),bd=br.A===bend.to?1:-1,bl={r:bend.r,dir:bend.dir,u:bend.dir===1?bend.r.len-2:2};
 const bp=E.gpsPlan(bl,{road:br.id,u:bd===1?br.len*.4:br.len*.6,label:br.name},B);
 assert.ok(bp&&["bend-left","bend-right"].includes(E.gpsProgress(bp,bl).kind));
 const labels=E.overviewLabelLayout([{x:50,y:60,text:"Plac",width:48,priority:100},{x:52,y:60,text:"Miasto",width:54,priority:20},{x:55,y:60,text:"Wieś",width:55,priority:10}],100,100,[]);
 assert.ok(labels.some(l=>l.text==="Plac"));for(const a of labels)for(const b of labels)if(a!==b)assert.ok(a.box.right<=b.box.left||a.box.left>=b.box.right||a.box.bottom<=b.box.top||a.box.top>=b.box.bottom);
 assert.ok(html.includes('id="map-practice"')&&html.includes('id="aid-footer"')&&html.includes('#accident[data-phase="quiz"]{position:fixed'));
 console.log("PASS: "+checked+" safe GPS transitions, no U-turn, upcoming bend arrows, map label separation and fixed quiz footer.");
}

// Render-only meshes stay inside the existing vehicle bounds; natural plants
// are deterministic across frames and do not rely on external images.
{
 for(const v of E.R.vehicles)for(const tall of [false,true]){
  const points=E.vehicleSilhouette(v.length,v.width,tall);
  assert.equal(points.length,12);
  assert.ok(points.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=v.length/2+1e-8&&Math.abs(y)<=v.width/2+1e-8));
 }
 const types=new Set(),heights=new Set(),tones=new Set();
 for(let i=0;i<80;i++){
  const a=E.vegetationVariant(12000+i*25,23000+i*13,3.7,true),b=E.vegetationVariant(12000+i*25,23000+i*13,3.7,true);
  assert.equal(JSON.stringify(a),JSON.stringify(b));types.add(a.conifer);heights.add(a.height);tones.add(a.tone);
  assert.equal(a.lobes.length,5);assert.ok(a.height>=12&&a.height<=28);
 }
 assert.equal(types.size,2);assert.ok(heights.size>15&&tones.size===4);
 assert.ok(html.includes("E.vehicleSilhouette(len,width,tall)")&&html.includes("function bush(")&&html.includes("E.vegetationVariant"));
 console.log("PASS: rounded vehicle render bounds and stable varied natural tree and shrub silhouettes.");
}

// Multi-touch map zoom anchors and pan do not change the player position.
{
 const w=390,h=360,base=E.drivingOverview(14000,22000,w,h,16,E.SIZE),p={x:125,y:148},q={x:170,y:180},world=base.unproject(p.x,p.y);
 const v=E.overviewGesture(base,w,h,p,q,2,E.SIZE),next=E.drivingOverview(v.cx,v.cy,w,h,v.zoom,E.SIZE);
 const after=next.project(...world);assert.ok(Math.hypot(after[0]-q.x,after[1]-q.y)<1e-6);
 assert.equal(v.zoom,32);
 const drag=E.overviewGesture(next,w,h,q,{x:q.x+40,y:q.y-20},1,E.SIZE);assert.ok(drag.cx<v.cx&&drag.cy>v.cy);
 assert.equal(E.overviewGesture(next,w,h,p,p,1e8,E.SIZE).zoom,4096);
 assert.equal(E.overviewGesture(next,w,h,p,p,.00001,E.SIZE).zoom,1);
 assert.ok(html.includes('touch-action:none;overscroll-behavior:none;-webkit-user-select:none')&&html.includes('overviewCanvas.addEventListener("touchmove"')&&html.includes('headingMapGesture('));
 assert.ok(html.includes("for(const pad of E.practicePads)")&&html.includes("mapCenter={x:E.practiceSite.x+E.practiceSite.w/2"));
 console.log("PASS: anchored continuous pinch zoom, map dragging, bounded world and visible maneuver pads.");
}
{
 const sites=E.ruralScenarios,rough=sites.filter(h=>h.type==="rough"),wild=sites.filter(h=>h.type==="wildlife");
 assert.ok(rough.length>100&&wild.length>50);assert.ok(E.signCoverage()["A-11"].sites>=10);
 let maxGap=0;
 for(const r of E.roads.filter(r=>!r.urban&&!r.oneway&&!r.station&&!r.ramp&&!r.feature.parking&&!r.feature.closed&&!r.feature.coast&&!r.feature.bypass&&!r.feature.wildlife&&r.len>=3500)){
  const list=[0,...sites.filter(h=>h.r===r).map(h=>h.d).sort((a,b)=>a-b),r.len];
  for(let i=1;i<list.length;i++)maxGap=Math.max(maxGap,list[i]-list[i-1]);
 }
 assert.ok(maxGap<6500,"empty rural gap "+maxGap);
 for(const h of sites){
  const code=h.type==="rough"?"A-11":"A-18b",s=E.signs.filter(s=>s.code===code&&s.value?.hazard===h.id);
  assert.equal(s.length,2);assert.ok(s.every(s=>{const d=E.warningTarget(s)-s.distance,range=E.warningRange(s.r,s.dir,s.code);return d>=range.min-1e-6&&d<=range.max+1e-6;}));
 }
 for(const h of wild){const p=E.lane(h.r,1,h.d,45);assert.equal(E.landAt(p.x,p.y),"forest");}
 const h=rough[0],r=h.r,g=E.fresh(B);Object.assign(g,E.lane(r,1,h.d));g.a=r.a;g.v=20;E.step(g,{gas:true},.025,false);assert.ok(g.roughWarning.includes("Nierówna")&&g.v<20.1);
 console.log("PASS: "+rough.length+" uneven road sites, "+wild.length+" woodland crossings, paired warning signs and max rural gap "+Math.round(maxGap)+" m.");
}
{
 const r=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&E.passZone(r,1,150)),g=E.fresh(B);
 Object.assign(g,E.lane(r,1,90));g.a=r.a;g.worldT=.01;g.emergencyNext=1e9;
 const n={id:"five-second-crash",kind:"car",road:r.id,dir:1,d:150,v:0,crashed:true,crashAt:g.worldT};
 g.traffic=[n];for(let i=0;i<19;i++)E.advanceWorld(g,.25);
 assert.ok(g.traffic.includes(n));E.advanceWorld(g,.25);
 assert.ok(!g.traffic.includes(n));assert.ok(E.npcRecoveryVehicles(g).some(v=>v.n.kind==="tow"));assert.equal(g.fuel,50);assert.equal(g.dist,0);
 assert.ok(E.npcRecoveryVehicles(g).filter(v=>v.n.kind==="tow").every(v=>Math.abs(E.projection(r,v.p.x,v.p.y).side-E.projection(r,E.npcPoint(n).x,E.npcPoint(n).y).side)<.01));
 assert.ok(E.npcRecoveryVehicles(g).some(v=>v.n.id===n.id&&!v.n.towed),"wreck stays on the road until winched");
 console.log("PASS: persistent autonomous wreck custody after 5s, approaching roadside tow, no player penalty.");
}

// Exercise the real overview event handlers in both pointer and native-touch
// branches. A completed pinch/drag must never select a GPS destination.
{
 const map=doc.getElementById("overview-canvas"),mapButton=doc.getElementById("map-toggle"),feedback=doc.getElementById("gps-feedback"),position=doc.getElementById("overview-position");
 for(const native of [false,true]){
  if(native)win.ontouchstart=null;else delete win.ontouchstart;

  startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
  messageHandlers.message({origin:loc.origin,source:parent,data:{type:"trenerki-driving-restore",mode:"journey",snapshot:null}});
  doc.getElementById("road-quiz-0").onclick();
  mapButton.onclick();const initial=position.textContent,initialProjection=win.testMapProjection;
  const p=(id,x,y)=>({pointerId:id,identifier:id,pointerType:"touch",clientX:x,clientY:y,button:0,preventDefault(){}});
  const send=(type,changed,touches)=>map.handlers[type]({changedTouches:changed,touches,preventDefault(){}});
  if(native){
   send("touchstart",[p(1,140,230),p(2,240,230)],[p(1,140,230),p(2,240,230)]);
   send("touchmove",[p(1,80,230),p(2,300,230)],[p(1,80,230),p(2,300,230)]);
   send("touchend",[p(1,80,230),p(2,300,230)],[]);
  }else{
   map.handlers.pointerdown(p(1,140,230));map.handlers.pointerdown(p(2,240,230));
   map.handlers.pointermove(p(1,80,230));map.handlers.pointermove(p(2,300,230));
   map.handlers.pointerup(p(1,80,230));map.handlers.pointerup(p(2,300,230));
  }
  assert.ok(win.testMapProjection.scale/initialProjection.scale>2,"pinch zooms through actual event handlers");
  assert.ok(position.textContent!==initial);map.onclick(p(1,190,230));
  assert.equal(feedback.textContent,"Wybierz cel na mapie.","no synthetic destination after pinch");
  const before=win.testMapProjection;
  if(native){send("touchstart",[p(3,190,230)],[p(3,190,230)]);send("touchmove",[p(3,220,250)],[p(3,220,250)]);send("touchend",[p(3,220,250)],[]);}
  else{map.handlers.pointerdown(p(3,190,230));map.handlers.pointermove(p(3,220,250));map.handlers.pointerup(p(3,220,250));}
  assert.ok(Math.hypot(win.testMapProjection.cx-before.cx,win.testMapProjection.cy-before.cy)>1,"pan changes map center");
  assert.equal(feedback.textContent,"Wybierz cel na mapie.");
  doc.getElementById("map-practice").onclick();
  assert.ok(feedback.textContent.includes("Plac manewrowy · kat. B"));
  assert.equal(doc.getElementById("map-go").disabled,false);
  const site=E.practiceSite,view=win.testMapProjection;
  const pad=E.practicePadFor(B),point=view.project(pad.cx,pad.y+pad.h/2);
  doc.getElementById("map-cancel").onclick();
  if(native){send("touchstart",[p(4,...point)],[p(4,...point)]);send("touchend",[p(4,...point)],[]);}
  else{map.handlers.pointerdown(p(4,...point));map.handlers.pointerup(p(4,...point));}
  assert.ok(feedback.textContent.includes("Plac manewrowy · kat. B"),"tap on compound must select category B rather than an arbitrary street");
  assert.equal(doc.getElementById("map-go").disabled,false);
  doc.getElementById("map-cancel").onclick();doc.getElementById("map-close").onclick();
 }
 delete win.ontouchstart;
 console.log("PASS: actual pointer/native TouchEvent map pinch and drag handlers, no accidental waypoint, reachable category B practice pad.");
}
// Polish automotive fleet: separate silhouettes and stable persisted old indices.
{
 const M=E.classicModels,ids=M.map(m=>m.id);
 assert.equal(new Set(ids).size,22);assert.ok(["126p","125p","polonez","zuk","lublin","star","jelcz","wsk","komar","refuse"].every(id=>ids.includes(id)));
 assert.equal(E.R.vehicles[B].label,"Samochód osobowy");assert.equal(E.R.vehicles[0].label,"Motorower");
 for(const m of M){
  const v=E.R.vehicles.find(v=>v.model===m.id);assert.ok(v&&v.cat===m.cat&&v.length===m.length&&v.width===m.width,m.id);
  assert.ok(E.practicePadFor(E.R.vehicles.indexOf(v)));
  assert.equal(E.classicProfile(m.id),m);
  if(!["D","T"].includes(m.cat)){assert.equal(E.actorLength({kind:"car",model:m.id}),m.length);assert.equal(E.actorWidth({kind:"car",model:m.id}),m.width);}
 }
 const road=E.roads.find(r=>!r.oneway&&!r.urban&&!r.feature.parking&&!r.station&&r.width>=9&&r.len>1500),motorway=E.roads.find(r=>r.motorway),seen=new Set();
 for(let i=0;i<100;i++){const m=E.classicModelForRoad(road,i,"car");seen.add(m.id);assert.ok(E.npcModelAllowed({model:m.id},road,1));const fast=E.classicModelForRoad(motorway,i,"car");assert.ok(fast.cat!=="AM"&&fast.cat!=="T");}
 assert.ok(seen.size>=17);assert.ok(!E.npcModelAllowed({model:"komar"},motorway,1));
 const bus=E.busAt(E.busRoutes[0],0);assert.ok(["jelcz043","autosan"].includes(bus.model));
 assert.ok(html.includes("function classicVehicle(")&&html.includes('m.style==="micro"')&&html.includes('m.style==="scooter"'));
 console.log("PASS: "+M.length+" selectable original Polish vehicle profiles, diverse autonomous fleet, legal moped motorway exclusion and bus models.");
}

// Reproduce the user's exact M2 coast departure, both directions on all six beaches.
{
 let count=0;
 for(const r of E.roads.filter(r=>r.name.startsWith("Wyjazd · Plaża")||r.name.startsWith("Dojazd · Plaża")))for(const dir of [1,-1]){
  const g=E.fresh(B);Object.assign(g,E.lane(r,dir,r.len*.5));g.a=E.direct(r,dir).a;g.dist=100;g.missionCompleted={B:[1]};
  assert.ok(E.startMission(g,2));g.dist+=50;
  const route=E.missionPlan(g);assert.ok(route&&E.missionRouteCovers(route,"stop"),r.name+" "+dir);
  assert.ok(route.meters>=2000);assert.equal(g.mission.start,100);assert.equal(g.dist,150);
  assert.ok(E.gpsProgress(route,E.locate(g.x,g.y,g.a)));
  for(let i=1;i<route.legs.length;i++){const a=route.legs[i-1],b=route.legs[i];assert.ok(E.gpsTransitionAllowed(E.direct(E.roads[a.road],a.dir),E.direct(E.roads[b.road],b.dir)));}
  count++;
 }
 assert.ok(count>=48);
 console.log("PASS: M2 finds reachable STOP route from "+count+" coastal starts, without forbidden U-turn or progress reset.");
}
{
 const r=E.roads.find(r=>r.name==="Wyjazd · Plaża Zachodnia 1"&&r.len>200),g=E.fresh(B);
 Object.assign(g,E.lane(r,1,85));g.a=r.a;
 const n={id:"tow-beach-wreck",kind:"car",road:r.id,dir:1,d:92,v:0,color:"#99aabb"};
 const other={id:"tow-beach-queue",kind:"car",road:r.id,dir:1,d:70,v:0,color:"#99aabb"};
 g.traffic=[n,other];assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>0,n));
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 let shown=0;
 E.accidentVehicles(g);
 for(let i=0;i<=90;i++){g.accident.recovery.elapsed=i/10;
  for(const item of E.accidentVehicles(g).filter(o=>o.n.kind==="tow")){
   shown++;const road=E.roads[g.accident.towPlan.road],p=E.projection(road,item.p.x,item.p.y);
   const wreck=E.npcPoint(n);assert.ok(Math.abs(p.side-E.projection(road,wreck.x,wreck.y).side)<.02);
   assert.ok((wreck.x-item.p.x)*Math.cos(item.p.a)+(wreck.y-item.p.y)*Math.sin(item.p.a)<-4);
   for(const car of [n,other])assert.ok(!E.npcContact({...item.p,length:8,width:2.4},{...E.npcPoint(car),a:E.npcHeading(car),length:E.actorLength(car),width:E.actorWidth(car)}));
  }
 }
 assert.ok(shown>=70,"tow should be visible aligned in front of the wreck");
 assert.ok(html.includes(">Plac manewrowy</button>")&&html.includes('C.fillText("Plac manewrowy"'));
 console.log("PASS: player-accident tow reverses in line with the wreck and never overlaps queued cars; full map practice label.");
}

 // Ten nonrepeating five-question visits and an interrupted saved attempt.
 {
  const p=E.practiceSite,g=E.fresh(B),unique=new Set();
  assert.equal(E.practiceExamBank.length,50);
  for(let visit=0;visit<10;visit++){
   Object.assign(g,{x:p.x+20,y:p.y+20});assert.ok(E.roadQuizTick(g,.05,()=>.37));
   assert.equal(g.practiceExam.ids.length,5);
   for(let i=0;i<5;i++){
    const q=E.roadQuizQuestion(g);assert.equal(q.kind,"practice");assert.equal(q.number,i+1);assert.ok(!unique.has(q.text));unique.add(q.text);
    if(visit===4&&i===2){const saved=JSON.parse(JSON.stringify(g)),r=E.fresh(B);E.restoreRoadQuiz(r,saved);assert.equal(E.roadQuizQuestion(r).text,q.text);assert.equal(r.practiceExam.index,2);}
    const ans=E.answerRoadQuiz(g,q.correct);assert.ok(ans.ok);assert.equal(ans.complete,i===4);
   }
   assert.ok(!g.practiceExam&&!E.roadQuizTick(g,.05));
   Object.assign(g,{x:p.x-20,y:p.y-20});E.roadQuizTick(g,.05);
  }
  assert.equal(unique.size,50);assert.equal(g.bank,250);
  assert.ok(html.includes('Plac manewrowy · "+active.number+"/5"'));
  console.log("PASS: ten nonrepeating five-question practice visits, persisted progress and no repeat inside a visit.");
 }
 // Casualties are transported by ambulance, never by the tow truck.
 {
  for(const kind of ["pedestrian","cyclist"]){
   const g=E.fresh(B),r=E.locate(g.x,g.y,g.a).r,cy={id:"injured-rider",kind:"cycle",road:r.id,dir:1,d:Math.min(r.len-1,20),v:4};
   if(kind==="cyclist")g.traffic=[cy];
   assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>0,kind==="cyclist"?cy:null,kind==="pedestrian"?{kind,x:g.x,y:g.y,id:"person"}:null));
   assert.equal(g.accident.victim.kind,kind);assert.ok(!g.accident.wreck);
   for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
   E.tickAccident(g,2);assert.ok(!g.accident.victim.collected&&E.medicalCasualty(g));
   E.tickAccident(g,E.ambulanceTiming.ready-2);E.tickAccident(g,E.ambulanceTiming.loaded);assert.ok(g.accident.victim.collected);
   const visuals=E.accidentVehicles(g);assert.ok(visuals.length&&visuals.every(o=>o.n.kind==="emergency"&&o.n.service===1));
   assert.ok(!g.traffic.includes(cy));
   const saved=JSON.parse(JSON.stringify(g)),restored=E.fresh(B);Object.assign(restored,saved);E.restoreAccidentQuiz(restored);assert.equal(restored.accident.victim.kind,kind);
  }
  console.log("PASS: injured cyclist and pedestrian ambulance only, no wreck or tow, pickup and save/restore.");
 }

 // Autonomous cyclist recovery must never produce a tow truck or a towed person.
 {
  const r=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&E.passZone(r,1,150)),g=E.fresh(B);
  Object.assign(g,E.lane(r,1,90));g.a=r.a;g.worldT=.01;g.emergencyNext=1e9;
  const n={id:"medical-npc-cycle",kind:"cycle",road:r.id,dir:1,d:150,v:0,crashed:true,crashAt:g.worldT};
  g.traffic=[n];for(let i=0;i<20;i++)E.advanceWorld(g,.25);
  assert.ok(!g.traffic.includes(n));const rescue=E.npcRecoveryVehicles(g);
  assert.ok(rescue.length>0&&rescue.every(v=>v.n.kind==="emergency"&&v.n.service===1&&!v.n.towed));
  assert.ok(E.casualtyUnavailable(g,n.id));assert.ok(!E.casualtyUnavailable(E.fresh(B),n.id));
  assert.equal(g.dist,0);assert.equal(g.fuel,50);
 }
 // A procedural pedestrian stays at the accident location rather than continuing
 // across the street or reappearing immediately after the ambulance picks up.
 {
  const c=E.crossings[0],g=E.fresh(B);Object.assign(g,{x:c.x,y:c.y,a:c.r.a});g.worldT=42;
  const p=E.ped(c,g.worldT);assert.ok(E.crossingPeopleNear(g,25).some(a=>a.id===p.id));
  assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>0,null,{...p,kind:"pedestrian"}));
  assert.ok(!E.crossingPeopleNear(g,25).some(a=>a.id===p.id));
  const casualty=E.medicalCasualty(g);assert.equal(casualty.fallFromX,p.x);assert.equal(casualty.fallFromY,p.y);assert.ok(E.playerBodies(g).every(b=>E.pedestrianClearance(casualty,b)>=.49));assert.ok(Number.isFinite(casualty.fallA));
  assert.ok(E.nearby(g,25).some(a=>a.id===p.id),"crosswalk geometry must remain present");
  for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
  E.tickAccident(g,E.ambulanceTiming.ready);assert.ok(E.medicalCasualty(g));
  E.tickAccident(g,E.ambulanceTiming.loaded);assert.equal(E.medicalCasualty(g),null);assert.ok(E.casualtyUnavailable(g,p.id));
  const saved=JSON.parse(JSON.stringify(g)),restored=E.fresh(B);Object.assign(restored,saved);E.restoreParkedDamage(restored,saved);
  restored.accident=null;assert.ok(E.casualtyUnavailable(restored,p.id));assert.ok(!E.crossingPeopleNear(restored,25).some(a=>a.id===p.id));
  restored.worldT+=121;assert.ok(!E.casualtyUnavailable(restored,p.id));
  assert.ok(html.includes("E.crossingPeopleNear(actorView")&&html.includes("E.medicalCasualty(g)"));
 }
 // Quiz lock at physics level, including direct calls and fixed-step input debt.
 {
  const g=E.fresh(B),p=E.practiceSite;Object.assign(g,{x:p.x+20,y:p.y+20});assert.ok(E.practiceExamTick(g,()=>.1));
  const x=g.x,y=g.y,d=g.dist,f=g.fuel,t=g.worldT;
  for(let i=0;i<15;i++)E.step(g,{gas:true,right:true},.025,false);
  assert.equal(g.x,x);assert.equal(g.y,y);assert.equal(g.dist,d);assert.equal(g.fuel,f);assert.ok(g.worldT>t);
  console.log("PASS: automatic cyclist ambulance, procedural pedestrian removed from active stream, isolated saved medical state and mandatory yard quiz input lock.");
 }

// Bicycles, motorcycles and mopeds keep separate fallen riders and machines.
{
 const car={x:0,y:0,a:0,length:4.4,width:1.8};
 const types=[{kind:"cycle"},{kind:"car",model:"wsk"},{kind:"pirate",model:"junak"},{kind:"car",model:"komar"},{kind:"car",model:"osa"}];
 for(const type of types)for(const a of [0,Math.PI/4,Math.PI/2,Math.PI])for(const [x,y] of [[2.1,0],[-2.1,0],[0,.8],[0,-.8],[2.1,.85]]){
  const kind=E.twoWheelKind(type),v=E.makeTwoWheelFall({...type,kind,id:"fall-qa",x,y,a},[car],10),g={worldT:10.2,accident:{victim:v,arrivalElapsed:0},traffic:[]};
  assert.ok(v.riderSeparation&&v.machine&&Math.hypot(v.x-v.machine.x,v.y-v.machine.y)>1.1);
  assert.ok(E.pedestrianClearance(v,car)>=.60);
  assert.equal(E.fallenTwoWheelers(g)[0].n.fallRoll,0);
  g.accident.arrivalElapsed=1.2;assert.ok(Math.abs(E.fallenTwoWheelers(g)[0].n.fallRoll)>1.4);
  assert.ok(E.fallenTwoWheelers(g)[0].n.riderDetached);assert.equal(E.fallenRiders(g).length,1);
 }
 for(const type of types){
  const g=E.fresh(B),r=E.locate(g.x,g.y,g.a).r,hit={...type,id:"rider-qa",road:r.id,dir:1,d:Math.min(r.len-1,20),v:4,wait:0},p=E.npcPoint(hit);
  Object.assign(g,{x:p.x,y:p.y,a:E.npcHeading(hit)});g.traffic=[hit];
  assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>0,hit));
  assert.equal(g.accident.victim.kind,E.twoWheelKind(type));assert.ok(!g.accident.wreck);
  E.tickAccident(g,2);assert.ok(E.accidentVehicles(g).length&&E.accidentVehicles(g).every(o=>o.n.service===1));
  assert.equal(E.fallenRiders(g).length,1);assert.equal(E.fallenTwoWheelers(g).length,1);
  for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
  E.tickAccident(g,E.ambulanceTiming.ready-2);assert.equal(E.fallenRiders(g).length,1);
  E.tickAccident(g,E.ambulanceTiming.loaded);assert.equal(E.fallenRiders(g).length,0);assert.equal(E.fallenTwoWheelers(g).length,1);
  E.tickAccident(g,E.ambulanceTiming.end-E.ambulanceTiming.loaded+.001);assert.equal(E.fallenTwoWheelers(g).length,0);
 }
 console.log("PASS 100 two-wheel impact poses, separate rider and vehicle, ambulance-only dispatch and medical handover");
}

// A crossing walker takes a continuous route around a stopped vehicle; a
// moving car makes the pedestrian wait and raise a hand without entering it.
{
 const car={x:0,y:0,a:0,length:4.4,width:1.8,v:0};
 for(const axis of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  let prior=null,protested=false;
  for(let i=0;i<180;i++){
   const u=-7+i*.08,raw={id:"avoid-"+axis,x:Math.cos(axis)*u,y:Math.sin(axis)*u,a:axis,v:1.1,walking:true,crossing:true,walkDistance:i*.08};
   const p=E.pedestrianAvoidance(raw,prior,[car],.075);
   assert.ok(E.pedestrianClearance(p,car)>=.398,"pedestrian entered parked car");
   if(prior)assert.ok(Math.hypot(p.x-prior.x,p.y-prior.y)<.14,"pedestrian jumped");
   protested||=p.gesture==="protest";prior=p;
  }
  assert.ok(protested);assert.ok(prior.x*Math.cos(axis)+prior.y*Math.sin(axis)>2.5,"pedestrian failed to go around");
 }
 const b={...car,v:4},raw={id:"crossing-wait",x:-3,y:0,a:0,v:1.1,walking:true,crossing:true};
 const q=E.pedestrianAvoidance(raw,raw,[b],.075);assert.equal(q.walking,false);assert.equal(q.gesture,"protest");assert.ok(E.pedestrianClearance(q,b)>=.398);
 console.log("PASS pedestrian detours, clearances, bounded steps and waiting/protest beside moving vehicles");
}

// NPC yields before the zebra crossing even when the pedestrian is on the opposite half.
{
 const c=E.crossings.find(c=>c.r.len>170&&!c.r.oneway&&!c.school&&c.d>75&&c.r.len-c.d>60),r=c.r;
 for(const dir of [1,-1])for(const length of [4.5,11.5])for(const grip of [.65,1]){
  const at=dir===1?c.d:r.len-c.d;
  const person=E.ped(c,(dir===1?6.1:34.1)-c.phase);
  assert.ok(person.entering);assert.ok(Math.abs(E.projection(r,person.x,person.y).side)>r.width/4);
  const stop=E.pedestrianYield(r,dir,at-30,length,[person],grip);
  assert.ok(Number.isFinite(stop.cap)&&stop.cap>0);
  assert.equal(E.pedestrianYield(r,dir,at-length/2-3,length,[person],grip).cap,0);
  assert.equal(E.pedestrianYield(r,dir,at+length+5,length,[person],grip).cap,Infinity);
  assert.equal(E.pedestrianYield(r,dir,at-30,length,[{...person,road:r.id+1}],grip).cap,Infinity);
  assert.equal(E.pedestrianYield(r,dir,at-30,length,[{...person,crossing:false,entering:false}],grip).cap,Infinity);
  if(grip<1)assert.ok(stop.cap<E.pedestrianYield(r,dir,at-30,length,[person],1).cap);
 }
 // Run actual world ticks from a stopped player on the other side of the road.
 const g=E.fresh(B),at=c.d,start=at-30;
 Object.assign(g,E.lane(r,-1,r.len-at+25));g.a=E.direct(r,-1).a;g.v=0;
 g.worldT=56+6.1-c.phase;g.emergencyNext=1e9;
 const npc={id:"crosswalk-full-width",kind:"car",road:r.id,dir:1,d:start,v:9,wait:0,signal:0};
 g.traffic=[npc];let braked=false;
 for(let i=0;i<95;i++){E.advanceWorld(g,.05);if(npc.braking)braked=true;}
 assert.ok(braked);assert.ok(npc.d<at-E.actorLength(npc)/2,"front bumper must stop before zebra centre");
 assert.ok(npc.v<.5,"car waits while pedestrian is crossing");
 const before=npc.d;
 for(let i=0;i<160;i++)E.advanceWorld(g,.05);
 assert.ok(npc.d>before+3||npc.road!==r.id,"car resumes when pedestrian has cleared");
 assert.equal(g.dist,0);assert.equal(g.fuel,50);
 console.log("PASS: full-width crossing priority, wet braking, bus front bumper, autonomous stop and restart while player remains parked.");
}

 // Animal footprint and movement regression.
 {
  const p={x:0,y:0,a:0},cat={species:"cat",x:2.5,y:0,a:Math.PI/2,visible:true};
  assert.ok(!E.animalContact(p,4.5,1.85,cat),"clear bumper");
  assert.ok(E.animalContact(p,4.5,1.85,{...cat,x:2.2}),"contact bumper");
  assert.ok(!E.animalContact(p,4.5,1.85,{...cat,x:0,y:1.6}),"safe lateral clearance");
  assert.ok(E.animalContact(p,12,2.55,{...cat,x:5.9}),"long bus front");
  assert.ok(!E.animalContact({...p,a:Math.PI/2},4.5,1.85,{...cat,x:0,y:2.5,a:0}),"rotated vehicle clear");
  assert.ok(!E.animalContact(p,12,2.55,{...cat,visible:false}),"hidden animal");
  const pets=E.hazards.filter(h=>h.type==="pet");
  assert.ok(pets.some(h=>h.species==="cat")&&pets.some(h=>h.species==="dog"),"species coverage");
  for(const h of pets){
   const start=13+(h.id%7)*2,t=start-h.phase+1.5,a=E.wildlife(h,t);
   assert.ok(a.visible&&a.v>0,"active pet");
   for(const dir of [1,-1]){
    const at=dir===1?h.d:h.r.len-h.d,crossing={...a,x:h.x,y:h.y,crossing:true};
    assert.ok(Number.isFinite(E.animalYield(h.r,dir,at-25,4.5,h,crossing,1)),"brake");
    assert.ok(E.animalYield(h.r,dir,at-25,4.5,h,crossing,.65)<E.animalYield(h.r,dir,at-25,4.5,h,crossing,1),"wet road");
    assert.equal(E.animalYield(h.r,dir,at-6,12,h,crossing,1),0);
    assert.equal(E.animalYield(h.r,dir,at-20,4.5,h,{...crossing,visible:false}),Infinity);
    assert.equal(E.animalYield(h.r,dir,at+20,4.5,h,crossing),Infinity);
   }
  }
  const h=pets.find(h=>h.species==="cat"),r=h.r,t=13+(h.id%7)*2-h.phase+(r.width+14)/4.2/2;
  const a=E.wildlife(h,t),g=E.fresh(B),ahead=E.playerLength(g)/2-.12;
  Object.assign(g,{x:a.x-Math.cos(r.a)*ahead,y:a.y-Math.sin(r.a)*ahead,a:r.a,v:0,worldT:t,emergencyNext:1e12});
  E.step(g,{},.025,true);assert.ok(g.done&&g.events.some(z=>z.msg.includes("Kolizja ze zwierzęciem domowym.")),"physics cat contact");
  const site=E.hazards.find(h=>h.type==="wildlife"&&!h.domestic&&E.faunaNear(h.x,h.y,100,0).some(a=>!a.domestic));
  assert.ok(site,"resident site");
  const initial=E.faunaNear(site.x,site.y,100,0).find(a=>!a.domestic);
  let prev=initial,max=0,rest=false;
  for(let i=1;i<=800;i++){
   const a=E.faunaNear(site.x,site.y,100,i*.05).find(a=>a.id===initial.id);
   assert.ok(a&&Math.hypot(a.x-prev.x,a.y-prev.y)<=.166,"continuous animal path");max=Math.max(max,a.v);rest ||= a.v===0;prev=a;
  }
  assert.ok(max>1.1&&rest,"run and rest");
  assert.ok(html.includes("g.animalWarning"));
  console.log("PASS: oriented animal contact, wet-road braking, actual cat collision, continuous wild running and rest.");
  // Stable species, actual off-road habitats, and geometry at three detail levels.
  const populations=new Set(),sites=[...E.hazards.filter(h=>h.type==="wildlife"||h.type==="pet").slice(0,130),...E.hazards.filter(h=>h.domestic).slice(-100)];
  let residents=0;
  for(const h of sites)for(const a of E.faunaNear(h.x,h.y,120,1700000000)){
   populations.add(a.species);residents++;
   assert.ok(!["water","boundary","airport","beach","town"].includes(E.landAt(a.x,a.y)),"invalid animal habitat");
   assert.ok(!E.roadsNear(a.x,a.y,18).some(r=>E.projection(r,a.x,a.y).dist<r.width/2-.01),"resident on carriageway");
   assert.ok(a.gaitStrength>=0&&a.gaitStrength<=1&&a.grazeAmount>=0&&a.grazeAmount<=1);
  }
  for(const species of ["deer","moose","roe","boar","fox","hare","wolf","badger","cow","sheep","horse","goat","dog","cat","chicken"])assert.ok(populations.has(species),"missing living species "+species);
  const meshStart=html.indexOf(" const animalProfiles="),meshEnd=html.indexOf(" function citizenMesh(",meshStart);
  assert.ok(meshStart>=0&&meshEnd>meshStart);
  const {animalMesh,animalProfiles}=new Function("E",html.slice(meshStart,meshEnd)+";return {animalMesh,animalProfiles};")(E);
  let meshTests=0;
  for(const species of Object.keys(animalProfiles))for(const scale of [3,15,70])for(const behavior of ["graze","walk","run","watch"]){
   const ob={species,x:0,y:0,a:.2,seed:42,visible:true,v:behavior==="run"?3:behavior==="walk"?.7:0,behavior,walkDistance:2.2};
   let faces=0;
   const count=animalMesh(ob,120,scale,(x,y,z)=>x,(p,col)=>{faces++;assert.ok(p.every(q=>q.every(Number.isFinite)&&q[2]>=-.1&&q[2]<=3.3));},c=>c,1);
   assert.ok(faces>100&&count===faces);meshTests++;
  }
  assert.equal(meshTests,180);
  assert.ok(html.slice(html.indexOf(" function drawMirrors("),html.indexOf(" function draw(elapsed")).includes("E.livingAnimalsNear(view.origin.x,view.origin.y"));
  console.log("PASS: "+populations.size+" living animal species, "+residents+" habitat samples and "+meshTests+" articulated animal mesh cases.");
 }

// Keys received by the account page must reach the actual iframe handlers.
{
 const original=E.step,samples=[];E.step=(g,k,dt)=>{samples.push({...k});return original(g,k,dt,false);};
 startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
 const send=(data,origin=loc.origin,source=parent)=>messageHandlers.message({origin,source,data:{type:'trenerki-driving-key',mode:'journey',...data}});
 messageHandlers.message({origin:loc.origin,source:parent,data:{type:'trenerki-driving-restore',mode:'journey',snapshot:null}});
 send({action:'down',code:'KeyW'});nextFrame(100);assert.equal(samples.length,0,'mandatory question still blocks host keys');
 doc.getElementById('road-quiz-0').onclick();
 send({action:'down',code:'KeyW'});send({action:'down',code:'KeyD'});nextFrame(150);nextFrame(200);
 assert.ok(samples.some(k=>k.gas&&k.right),'host W+D reaches physics concurrently');
 send({action:'up',code:'KeyD'});send({action:'up',code:'KeyW'});samples.length=0;nextFrame(250);assert.ok(samples.every(k=>!k.gas&&!k.right));
 send({action:'down',code:'ArrowUp'},'https://untrusted.invalid');send({action:'down',code:'ArrowUp'},loc.origin,{});samples.length=0;nextFrame(300);assert.ok(samples.every(k=>!k.gas),'origin and parent source checked');
 send({action:'down',code:'ArrowUp'});send({action:'down',code:'ArrowLeft'});samples.length=0;nextFrame(350);assert.ok(samples.some(k=>k.gas&&k.left));
 send({action:'clear'});samples.length=0;nextFrame(400);assert.ok(samples.every(k=>!k.gas&&!k.left),'blur releases all relayed controls');
 send({action:'down',code:'KeyM'});assert.equal(doc.getElementById('overview').hidden,false);send({action:'down',code:'Escape'});assert.equal(doc.getElementById('overview').hidden,true);
 assert.ok(html.includes('id="map" tabindex="0"'));E.step=original;
 console.log('PASS actual iframe relay: W+D, arrows, key releases, blur, modal lock and origin/source isolation');
}
// The user's DK12 km 0.2 screenshot is woodland on both verges, not a field.
{
 const r=E.roads.find(r=>r.name==='Droga Leśna'&&Math.abs(r.A.x-1000)<1),p=E.lane(r,1,200,0);assert.ok(r);
 for(const side of [-1,1])for(const d of [25,60,150,300])assert.equal(E.landAt(p.x,p.y+side*d),'forest');
 const species=new Set();for(let i=0;i<100;i++){const v=E.vegetationVariant(1100+i*7,22060,3.7,true);assert.ok(v.height>=12&&v.height<=28);species.add(v.species);}
 assert.ok(['pine','spruce','birch','oak'].every(s=>species.has(s)));
 console.log('PASS reported DK12 km 0.2: continuous woodland both sides and mature 12–28m tree silhouettes');
}

// A visible rendering stall must not cancel physically held desktop controls.
{
 const original=E.step,samples=[];E.step=(g,k,dt)=>{samples.push({...k});return original(g,k,dt,false);};
 startGame(()=>E,doc,win,loc,nav,{},()=>({matches:false}),class{observe(){}},1,fn=>{nextFrame=fn},()=>1,()=>{});
 messageHandlers.message({origin:loc.origin,source:parent,data:{type:'trenerki-driving-restore',mode:'journey',snapshot:null}});doc.getElementById('road-quiz-0').onclick();
 const send=(action,code)=>messageHandlers.message({origin:loc.origin,source:parent,data:{type:'trenerki-driving-key',mode:'journey',action,code}});
 send('down','ArrowUp');send('down','ArrowLeft');nextFrame(100);nextFrame(150);assert.ok(samples.some(k=>k.gas&&k.left));
 samples.length=0;nextFrame(2500);assert.equal(samples.length,4,'a visible stall runs only 100 ms of fixed steps, never the full elapsed gap');assert.ok(samples.every(k=>k.gas&&k.left),'the held input is honored during the bounded recovery');samples.length=0;nextFrame(2550);assert.ok(samples.some(k=>k.gas&&k.left),'held controls survive a visible stall');
 for(const t of [2850,3150,3450,3750,4050,4350,4650]){samples.length=0;nextFrame(t);assert.equal(samples.length,8);assert.ok(samples.every(k=>k.gas&&k.left),'held controls survive consecutive slow frames');}
 samples.length=0;doc.hidden=true;nextFrame(6500);nextFrame(6550);assert.equal(samples.length,0,'hidden tab remains paused');doc.hidden=false;
 nextFrame(6600);assert.equal(samples.length,0,'visibility alone does not resume driving');E.step=original;
 console.log('PASS visible slow-frame held keyboard continuity, no catch-up travel, hidden-tab pause and explicit resume');
}

// Every box can be followed from the delivering lorry through the yard onto another lorry.
{
 const at=Date.parse("2026-12-02T23:00:00Z")/1000;
 assert.equal(E.warehouses.length,4);
 const seen=new Set(),places=Array.from({length:50},()=>new Set());
 for(let step=-30;step<=350;step++){
  const now=at+step*60, fleet=E.serviceFleet(now),trucks=fleet.filter(n=>n.serviceType==="freight");
  assert.equal(new Set(trucks.map(n=>n.line)).size,50);
  const boxes=trucks.map(n=>n.container).filter(Boolean);
  for(const n of trucks){const r=E.roads[n.road];assert.ok(E.gpsAllowed(r,n.dir,E.truckIndex));if(n.loading)places[n.fleet].add(n.depot);}
  for(const s of E.warehouses){
   assert.equal(E.gpsSiteTarget(s.id,E.truckIndex).road,s.dockRoad);
   for(const lot of E.dockStock(s.depot,now)){
    boxes.push(lot.container);
    if(seen.has(lot.planned+"-"+s.depot))continue;
    seen.add(lot.planned+"-"+s.depot);
    assert.equal(lot.pickup-lot.at,39*60);assert.notEqual(lot.deliveredBy,lot.pickupBy);
    assert.equal(E.truckAt(lot.deliveredBy,lot.at-.01).container,lot.container);
    assert.equal(E.truckAt(lot.deliveredBy,lot.at).road,s.dockRoad);
    assert.equal(E.truckAt(lot.pickupBy,lot.pickup-.01).container,null);
    assert.equal(E.truckAt(lot.pickupBy,lot.pickup).container,lot.container);
   }
  }
  assert.equal(boxes.length,70);assert.equal(new Set(boxes).size,70);
 }
 assert.ok(places.every(s=>s.size===4));
 const lot=E.dockStock(0,at)[0],saved={freightLedger:{["0:"+lot.planned]:{at:lot.at+31}}},t=lot.pickup;
 const restored=E.fresh();restored.worldT=t;E.restoreServiceState(restored,saved);
 assert.equal(E.dockStock(0,t+30,restored).find(x=>x.container===lot.container).pickup,t+31);
 assert.equal(E.serviceFleet(t+30,restored).find(n=>n.fleet===lot.pickupBy&&n.kind==="freight").container,null);
 assert.equal(E.serviceFleet(t+31,restored).find(n=>n.fleet===lot.pickupBy&&n.kind==="freight").container,lot.container);
 console.log("PASS four working depots, 50 trucks, unique container custody, midnight, restored delayed handoff and exact 39-minute collection");
}
{
 const start=Date.parse("2026-12-02T07:00:00Z")/1000;
 for(const stamp of [start,Date.parse("2026-06-03T06:00:00Z")/1000]){
  for(const line of E.schoolLines){
   const stops=new Set(line.morning.visits.map(v=>v.stop.id));
   assert.equal(stops.size,5);assert.deepEqual(stops,new Set(line.afternoon.visits.map(v=>v.stop.id)));
   for(const offset of [0,7*3600]){
    const begin=stamp+offset,run=E.schoolRun(line,begin),returning=offset!==0;
    assert.equal(run.elapsed,0);assert.equal(run.afternoon,returning);assert.ok(run.total<=30&&run.total>0);
    let before=0;
    for(const v of run.schedule.visits){
     const after=E.schoolBusAt(line.town,begin+v.end-.2),first=E.schoolBusAt(line.town,begin+v.start+.1);
     assert.equal(first.passengers,before);assert.equal(after.stop,v.stop.id);assert.equal(after.v,0);
     const change=(v.group<0?run.total:run.groups[v.group])*(returning===(v.group<0)?1:-1);
     assert.equal(after.passengers-before,change);before=after.passengers;
     const t=begin+(change>0?v.start+.2:v.end-.1),children=E.schoolChildrenNear({worldT:t,traffic:[]},v.stop.x,v.stop.y,26);
     const group=children.filter(p=>p.id.startsWith("pupil-"+line.town+"-"+v.stop.id+"-"));
     assert.equal(group.length,Math.abs(change));
     for(const p of group){const r=E.roads[v.stop.road];assert.ok(E.projection(r,p.x,p.y).side*v.stop.dir>r.width/2);}
    }
    assert.equal(before,0);
   }
  }
 }
 for(const day of ["2026-12-05","2026-12-06"])for(const h of ["07","14"])assert.ok(E.serviceFleet(Date.parse(day+"T"+h+":00:00Z")/1000).every(n=>n.serviceType!=="school"));
 console.log("PASS 12 school catchments, actual bay boarding/alighting, weekday schedule in Warsaw winter and summer time, no weekend runs");
}
{
 const g=E.fresh(),r=E.locate(g.x,g.y,g.a).r;
 g.worldT=1796194800;g.actorSeq=11;
 const n={id:"npc-11",kind:"car",road:r.id,dir:1,d:r.len*.5,v:3.2,lateral:r.width*.23,color:"#adbabe",wait:0,signal:1};
 g.traffic.push(n);
 const save=JSON.parse(JSON.stringify({worldT:g.worldT,actorSeq:g.actorSeq,nearTraffic:E.nearbyTrafficSave(g)}));
 const restored=E.fresh();restored.worldT=g.worldT+3;E.restoreNearbyTraffic(restored,save);
 assert.equal(restored.actorSeq,11);assert.equal(restored.traffic[0].id,n.id);assert.equal(restored.traffic[0].v,n.v);
 assert.deepEqual(E.npcPoint(restored.traffic[0]),E.npcPoint(n));
 const other=E.fresh();other.worldT=g.worldT+3600;E.restoreNearbyTraffic(other,save);assert.equal(other.traffic.length,0);
}

// The two optical fields are independent; clipped near geometry must stay inside the glass.
{
 const p={x:0,y:0,a:0},l=E.sideMirror(p,-1,1.8,160,90),r=E.sideMirror(p,1,1.8,160,90);
 assert.ok(html.includes('id="mirror-center"'));
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2,.4]){
  const center=E.sideMirror({...p,a},0,1.8,160,44);
  const at=(u,d)=>E.orientedPoint(p.x,p.y,a,u,d),pixel=(u,d)=>{const v=at(u,d);return center.project(v.x,v.y,1);};
  assert.ok(center.sees(at(-20,0))&&!center.sees(at(20,0)));
  assert.ok(Math.abs(pixel(-20,0)[0]-80)<1e-6);
  assert.ok(pixel(-20,-3)[0]<80&&pixel(-20,3)[0]>80);
  assert.ok(center.scaleAt(at(-8,0).x,at(-8,0).y)>center.scaleAt(at(-25,0).x,at(-25,0).y));
 }
 assert.ok(l.origin.y<0&&r.origin.y>0);
 assert.ok(l.sees({x:-1,y:-4.5},4.5,1.8)&&!l.sees({x:-1,y:4.5},4.5,1.8));
 assert.ok(r.sees({x:-1,y:4.5},4.5,1.8)&&!r.sees({x:-1,y:-4.5},4.5,1.8));
 assert.ok(!l.sees({x:18,y:-3})&&!r.sees({x:18,y:3}));
 for(const v of [l,r])for(const poly of [[[-20,-10,0],[20,-10,0],[20,10,0],[-20,10,0]],[[-1,-3,0],[-1,3,0],[-1,3,2],[-1,-3,2]]])assert.ok(v.polygon(poly).every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=-.0001&&x<=160.0001&&y>=-.0001&&y<=90.0001));
 const mirror=html.slice(html.indexOf(" function drawMirrors("),html.indexOf(" function draw(elapsed"));
 for(const k of ["E.roadsideProfile","E.roadsideClearRanges","E.roadMarkingRange","E.signsNear","E.signBoardView","paintWorldSign","renderVehicleMesh","E.busStopGeometry","E.homeAccessNear"])assert.ok(mirror.includes(k),"mirror must render actual world feature "+k);
 console.log("PASS: independent side optics, forward exclusion, bounded frustum and shared map geometry");
}

// A red-light question is from the road-law bank, not the startup lessons.
// Keep stable indices and the existing scoring even after a bank rewrite.
{
 const redCount=E.roadQuizBank.length-E.preparationLessons.length;
 assert.equal(redCount,40);assert.equal(E.practiceExamBank.length,50);assert.equal(E.aidBank.length,15);
 for(const bank of [E.roadQuizBank,E.practiceExamBank]){
  assert.equal(new Set(bank.map(r=>r[0])).size,bank.length);
  for(const row of bank){assert.equal(new Set(row.slice(1,4)).size,3);assert.ok(row[4]&&row[5].length>35);}
 }
 const g=E.fresh(B),seen=new Set();
 for(let i=0;i<redCount;i++){assert.ok(E.offerRoadQuiz(g,"red",()=>.19));const q=E.roadQuizQuestion(g);assert.equal(q.lesson,null);assert.ok(!seen.has(q.text));assert.ok(q.explanation.length>40);seen.add(q.text);g.roadQuiz=null;}
 assert.equal(seen.size,40);assert.ok(E.offerRoadQuiz(g,"start",()=>.1));assert.ok(E.roadQuizQuestion(g).lesson);assert.ok(E.answerRoadQuiz(g,E.roadQuizQuestion(g).correct).ok);
 for(const [i,v] of E.R.vehicles.entries()){
  const g=E.fresh(i),qs=new Set();
  for(const spec of E.missions){g.mission={id:spec.id,category:v.cat,phase:"quiz"};const q=E.missionQuestion(g);assert.ok(q.explanation&&q.options[q.correct]);assert.ok(!qs.has(q.text),"distinct scenario within category");qs.add(q.text);}
 }
 assert.equal(E.legacyPreparationLessons.length,25);
 console.log("PASS upgraded road, practice, preparation, aid and category-specific mission banks with feedback");
}


// Keep the real human geometry in the release gate, including distant/mobile
// silhouettes and riders. Do not allow a flat icon fallback or animated NaN.
{
 const profileStart=html.indexOf(" function citizenHash("),profileEnd=html.indexOf(" function uniqueCitizens(",profileStart);
 const meshStart=html.indexOf(" function citizenMesh("),meshEnd=html.indexOf(" function estateBenchMesh(",meshStart);
 assert.ok(profileStart>=0&&profileEnd>profileStart&&meshStart>profileEnd&&meshEnd>meshStart);
 const motionStart=html.indexOf("  function bicycleMotion("),motionEnd=html.indexOf("  function vehicleIndicatorState(",motionStart);
 assert.ok(motionStart>=0&&motionEnd>motionStart);
 const {citizenProfile,citizenMesh}=new Function("E",html.slice(profileStart,profileEnd)+html.slice(motionStart,motionEnd)+html.slice(meshStart,meshEnd)+";return {citizenProfile,citizenMesh};")(E);
 const roles=[{role:"adult"},{role:"teen"},{role:"elder"},{role:"child",child:true},{role:"mother"},{role:"drunk",seated:true},{role:"service",work:"shovel",reflective:true},{role:"service",work:"sign"},{riding:"cycle",seat:[0,0,.9],bar:[.5,0,1.1],v:4,pedal:1},{riding:"motorbike",seat:[0,0,.75],bar:[.5,0,1.0],v:6}];
 let cases=0;
 for(const [id,role] of roles.entries())for(const scale of [2,5,10,24])for(const time of [0,.21,1.2]){
  const p={id:"mesh-regression-"+id,x:2,y:5,a:.3,walking:true,v:1.1,walkDistance:time*1.1,...role},faces=[];
  citizenMesh(p,time,scale,(x,y,z)=>x+y+z,(points,color)=>faces.push({points,color}),(color)=>color,.65);
  assert.ok(faces.length>70,"human must retain a volumetric silhouette");
  assert.ok(faces.every(f=>f.points.length>=3&&f.points.every(q=>q.every(Number.isFinite))&&typeof f.color==="string"));
  if(!role.riding&&!role.seated&&!role.work){const height=Math.max(...faces.flatMap(f=>f.points.map(q=>q[2]))),expected=citizenProfile(p).height;
   assert.ok(height>expected*.90&&height<expected*1.13,"physical person height "+id);
  }
  cases++;
 }
 assert.equal(cases,120);
 console.log("PASS: 120 shared civilian/rider mesh poses at four camera distances; physical heights and finite articulated geometry.");
}

// Smooth locomotion and fabric regressions. Stance keeps the foot planted in
// distance space; swing has no discontinuity at takeoff, landing or wrap.
{
 for(const duty of [.52,.56,.64,.66])for(const stride of [.38,.95,1.5]){
  const eps=1e-6,foot=q=>E.gaitFoot(q,stride,duty,.10);
  for(const edge of [0,duty,1]){
   const a=foot(edge-eps),b=foot(edge+eps),m=foot(edge);
   assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-5);
   assert.ok(Math.abs((m.x-a.x)/eps-(b.x-m.x)/eps)<.001);
  }
  for(const q of [.05,.15,.25]){
   assert.equal(foot(q).z,0);
   assert.ok(Math.abs((foot(q+eps).x-foot(q).x)/eps+stride)<1e-6);
  }
 }
 const a=[0,0,.8],b=[.18,.03,.08],j=E.gaitJoint(a,b,.40,.40,1);
 const dist=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));
 assert.ok(Math.abs(dist(a,j)-.40)<1e-6&&Math.abs(dist(j,b)-.40)<1e-6);
 const profileStart=html.indexOf(" function citizenHash("),profileEnd=html.indexOf(" function uniqueCitizens(",profileStart),meshStart=html.indexOf(" function citizenMesh("),meshEnd=html.indexOf(" function estateBenchMesh(",meshStart);
 const {citizenProfile,citizenMesh,visualCitizen}=new Function("E",html.slice(profileStart,profileEnd)+html.slice(meshStart,meshEnd)+";return {citizenProfile,citizenMesh,visualCitizen};")(E);
 let count=0;const styles=new Set();
 for(let id=0;id<48;id++)for(const scale of [4,10,26])for(const phase of [0,.15,.32,.49,.65,.88,1]){
  const p={id:"cloth-test-"+id,x:0,y:0,a:.6,walking:true,v:1.1,gaitSpeed:phase===1?0:1.1,gaitDistance:phase*1.2},profile=citizenProfile(p),points=[];
  styles.add(profile.style);
  assert.equal(citizenProfile({...p,v:.8,walking:false}).height,profile.height);
  citizenMesh(p,phase,scale,(x,y,z)=>x+y+z,ps=>points.push(...ps),c=>c,1);
  assert.ok(points.length>150&&points.every(q=>q.every(Number.isFinite)&&q[2]>=-.12));
  assert.ok(Math.abs(Math.max(...points.map(q=>q[2]))-profile.height)<.22);count++;
 }
 assert.ok(styles.has("coat")&&styles.has("tracksuit")&&styles.has("jacket")&&styles.has("shirt"));
 assert.equal(count,1008);
 const first=visualCitizen({id:"visual-qa",x:0,y:0,a:0,walking:true,v:1.2,walkDistance:10},0);
 const stopped=visualCitizen({id:"visual-qa",x:.04,y:0,a:Math.PI/2,walking:false,v:0,walkDistance:10.04},.04);
 assert.ok(stopped.gaitSpeed>0&&stopped.gaitSpeed<first.gaitSpeed&&stopped.a>0&&stopped.a<Math.PI/2);
 console.log("PASS: continuous foot contacts, stable identities, smooth turns and "+count+" loose-clothing mesh poses.");
}



// 1980s / early 1990s wardrobes: distinct shoes, independent garment
// selection, denim, facial hair and hairstyles. Keep appearances stable.
{
 const p0=html.indexOf(" function citizenHash("),p1=html.indexOf(" function uniqueCitizens(",p0),m0=html.indexOf(" function citizenMesh("),m1=html.indexOf(" function estateBenchMesh(",m0);
 const {citizenProfile,citizenMesh}=new Function("E",html.slice(p0,p1)+html.slice(m0,m1)+";return {citizenProfile,citizenMesh};")(E);
 const styles=new Set(),shoes=new Set(),facial=new Set(),hair=new Set(),patterns=new Set();let cases=0,denim=0;
 for(let i=0;i<200;i++){
  const p={id:"retro-qa-"+i,x:0,y:0,a:.6,walking:true,v:1.1,gaitSpeed:1.1},m=citizenProfile(p);
  styles.add(m.style);shoes.add(m.shoeKind);facial.add(m.facial);hair.add(m.hairStyle);patterns.add(m.pattern);if(m.denim)denim++;
  assert.equal(JSON.stringify(m),JSON.stringify(citizenProfile({...p,v:0,walking:false})));
  for(const scale of [4,10,26])for(const phase of [.15,.65]){
   let points=0,max=-Infinity;
   citizenMesh({...p,gaitDistance:phase*1.2},phase,scale,(x,y,z)=>x+y+z,ps=>{for(const q of ps){assert.ok(q.every(Number.isFinite)&&q[2]>=-.12);max=Math.max(max,q[2]);points++;}},c=>c,1);
   assert.ok(points>150&&Math.abs(max-m.height)<.22);cases++;
  }
 }
 for(const kind of ["dress","miniskirt","skirt","shirt","denim","coat","tracksuit","jacket"])assert.ok(styles.has(kind),"missing retro garment "+kind);
 for(const kind of ["sandal","trainer","canvas","flat","leather","boot","loafer","heel"])assert.ok(shoes.has(kind),"missing footwear "+kind);
 for(const kind of ["moustache","full","sideburns","stubble","goatee"])assert.ok(facial.has(kind),"missing facial hair "+kind);
 assert.ok(hair.size>=7&&patterns.size===4&&denim>=20);assert.equal(cases,1200);
 console.log("PASS: "+cases+" retro civilian mesh poses, stable appearance, eight shoe types, independent dress and facial-hair selection.");
}


// Vehicle projection regression: a single bounded crop and an affine clip
// transform derived on the visible side of the near plane.
{
 const code=fs.readFileSync(new URL("../public/academy/driving-authored-renderer.js",import.meta.url),"utf8"),root={DrivingAuthoredMesh:{}};
 new Function("globalThis",code)(root);const project=root.DrivingAuthoredRenderer.projection;
 let points=0;
 for(const [w,h] of [[390,844],[1280,720],[130,75]])for(const near of [.35,.6])for(const x of [-1.7,-.2,.3,1,3,10,30,120])for(const heading of [0,.4,1.57,2.7]){
  const focal=w*.7,eye=1.25,horizon=h*.37,viewDepth=(x,y,z)=>x,proj=(x,y,z)=>x>=near?[w*.5+y*focal/x,horizon+(eye-z)*focal/x]:null;
  const env={camera:{width:w,height:h,near,viewDepth,tilt:0},P:proj,ctx:{canvas:{width:w,height:h}}},q=project(env,x,0,heading,4.2,1.8,1.6,{});
  if(!q)continue;
  assert.ok(q.x>=0&&q.y>=0&&q.x+q.w<=w&&q.y+q.h<=h);
  for(const u of [-2,0,2])for(const v of [-.7,0,.7])for(const z of [0,.8,1.6]){
   const X=x+u*Math.cos(heading)-v*Math.sin(heading),Y=u*Math.sin(heading)+v*Math.cos(heading),expected=proj(X,Y,z);if(!expected)continue;
   const M=q.matrix,c=[0,1,2,3].map(j=>M[j]*u+M[4+j]*v+M[8+j]*z+M[12+j]),actual=[q.x+(c[0]/c[3]+1)*q.w/2,q.y+(1-c[1]/c[3])*q.h/2];
   assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<.03);points++;
  }
 }
 assert.equal(points,3465);
 const a=html.indexOf(" function uniqueVehicleVisuals("),b=html.indexOf(" function clearInterpolation(",a);
 const unique=new Function(html.slice(a,b)+";return uniqueVehicleVisuals")();
 const p={x:0,y:0,a:0},items=unique([{n:{id:"a"},p},{n:{id:"a"},p:{...p,x:1}},{n:{id:"b"},p},{n:{},p},{n:{},p},{n:{id:"bad"},p:{...p,x:NaN}}]);
 assert.equal(items.length,4);assert.equal(items[0].p.x,1);
 assert.ok(!html.includes('const label=actor.line+(actor.container?'));
 const q=E.fresh(B);q.worldT=1796194800;const seen=new Set();let count=0;
 for(let i=0;i<100;i++){E.advanceWorld(q,.05);for(const n of q.traffic){if(!/^npc-\d+$/.test(n.id)||seen.has(n.id))continue;seen.add(n.id);const p=E.npcPoint(n),d=Math.hypot(p.x-q.x,p.y-q.y);assert.ok(d>=214&&d<=241);count++;}}
 assert.ok(count>0);
 console.log("PASS: "+points+" near-plane vehicle projections, unique visual IDs, hidden inventory labels and "+count+" background traffic entries outside the camera.");
}

{
 const a0=html.indexOf(" function citizenHash("),a1=html.indexOf(" function uniqueCitizens(",a0),b0=html.indexOf(" function citizenMesh("),b1=html.indexOf(" function estateBenchMesh(",b0);
 const {citizenMesh,citizenProjectedFaces,citizenRaster}=new Function("E",html.slice(a0,a1)+html.slice(b0,b1)+";return {citizenMesh,citizenProjectedFaces,citizenRaster};")(E);
 let cases=0;
 for(const id of ["retro-qa-1","retro-qa-2","retro-qa-3","retro-qa-5","retro-qa-6","retro-qa-20"])for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const d of [1,2.5,6,15])for(const phase of [.15,.65]){
  const cam={near:.35,width:390,height:844,viewDepth:(x,y,z)=>x,scaleAt:(x,y)=>170/x,project:(x,y,z)=>x>=.35?[195+y*170/x,440+(1.3-z)*170/x]:null},raw=[];
  citizenMesh({id,x:d,y:0,a:angle,walking:true,v:1.2,gaitSpeed:1.2,gaitDistance:phase},phase,cam.scaleAt(d,0),cam.viewDepth,(points,color)=>raw.push({points,color}),c=>c,1);
  const faces=citizenProjectedFaces(raw,cam);assert.ok(faces.length>30&&faces.every(f=>f.points.every(v=>v.every(Number.isFinite)&&v[2]>0)));
  const pix=new Uint8ClampedArray(390*844*4),zb=new Float32Array(390*844);citizenRaster(faces,{x:0,y:0,w:390,h:844},390,844,pix,zb);
  let n=0;for(let k=3;k<pix.length;k+=4)if(pix[k])n++;assert.ok(n>=6,"empty person "+id+" "+d);cases++;
 }
 const pix=new Uint8ClampedArray(16*16*4),zb=new Float32Array(16*16),near={points:[[1,1,.9],[14,1,.9],[1,14,.9]],color:"#ff0000"},far={points:[[1,1,.2],[14,1,.2],[1,14,.2]],color:"#0000ff"};
 for(const faces of [[near,far],[far,near]]){citizenRaster(faces,{x:0,y:0,w:16,h:16},16,16,pix,zb);assert.equal(pix[(3*16+3)*4],255);assert.equal(pix[(3*16+3)*4+2],0);}
 const clipCamera={near:.35,viewDepth:(x,y,z)=>x,project:(x,y,z)=>x>=.35?[y/x,z/x]:null};
 const cross=citizenProjectedFaces([{points:[[.1,0,0],[1,1,0],[1,1,1]],color:"#ffffff"}],clipCamera);
 assert.equal(cross.length,1);assert.equal(cross[0].points.length,4);assert.ok(cross[0].points.every(p=>p.every(Number.isFinite)));
 assert.equal(cases,192);console.log("PASS: 192 mobile citizen projection and depth-buffer cases, near/far face ordering and near-plane clipping.");
}


// Mirror lighting is continuous. The main camera keeps the existing 1/64
// steps. Repeated colours must stay identical across cache evictions.
{
 const a=html.indexOf(" function facetShader("),b=html.indexOf(" const vegetationCache=",a);
 assert.ok(a>0&&b>a);
 const shader=new Function(html.slice(a,b)+";return facetShader;")();
 for(const quantize of [true,false]){
  const shade=shader(quantize);
  for(let i=0;i<10000;i++){
   const n=((i%128)*6450917)%16777216,color="#"+n.toString(16).padStart(6,"0");
   const k=Math.sin(i)*2,factor=quantize?Math.round(k*64)/64:k;
   const expected="#"+[16,8,0].map(s=>Math.max(0,Math.min(255,Math.round(((n>>s)&255)*factor))).toString(16).padStart(2,"0")).join("");
   assert.equal(shade(color,k),expected);assert.equal(shade(color,k),expected);
  }
  assert.equal(shade("rgba(0,0,0,.1)",.3),"rgba(0,0,0,.1)");
 }
 console.log("PASS: 20000 main and mirror lighting samples with cache eviction.");
}

 // Persistent world registry: exact requested landmarks, stable IDs, complete
 // numbered building addresses, and real scheduled vehicle identities.
 {
  const world=E.worldRegistry(),ids=new Set(world.map(o=>o.object_id));
  assert.equal(ids.size,world.length);
  assert.ok(world.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&o.x>=0&&o.x<=100000&&o.y>=0&&o.y<=100000));
  const byKind=k=>world.filter(o=>o.kind===k);
  assert.equal(byKind("church").length,10);
  assert.equal(byKind("cemetery").length,10);
  assert.equal(E.cemeteries.length,10);
  assert.equal(E.urbanSites.filter(s=>s.kind==="community").length,2);
  assert.equal(byKind("road").length,E.roads.length);
  assert.equal(byKind("parked_vehicle").length,E.parkedCars.length);
  assert.equal(byKind("learner_vehicle").length,E.learnerCatalog.length);
  assert.equal(byKind("farm_vehicle").length,E.farmSites.length);
  assert.equal(byKind("bus_vehicle").length,E.busRoutes.length);
  assert.equal(byKind("tram_vehicle").length,E.tramLines.length*2);
  assert.equal(byKind("school_bus").length,E.schoolLines.length);
  assert.equal(byKind("garbage_vehicle").length,E.housingRoutes.length);
  assert.equal(byKind("freight_vehicle").length,50);
  assert.equal(byKind("forest").length,E.forests.length);
  assert.equal(byKind("lake").length,E.lakes.length);
  assert.equal(byKind("bridge").length,E.bridgeSpans.length);
  const buildings=byKind("building");
  assert.ok(buildings.every(o=>o.street&&o.house_number&&Number.isInteger(o.road_id)&&E.roads[o.road_id]?.name===o.street));
  assert.equal(new Set(buildings.map(o=>o.house_number)).size,buildings.length);
  for(const c of E.cemeteries){const site=E.urbanSites.find(s=>s.cemeteryId===c.id);assert.ok(site);assert.ok(E.gpsSiteTarget(site.id,B));}
  assert.ok(html.includes("for(const cemetery of E.cemeteries)"));
  assert.equal(JSON.stringify(E.worldRegistry()),JSON.stringify(world));
  console.log("PASS: "+world.length+" versioned world objects, exact parish/cemetery counts, all building addresses and registered fleets.");
 }

// Run the dedicated full-model recovery and rail regression in the release gate.
await import("./test-driving-recovery-rail.mjs");

