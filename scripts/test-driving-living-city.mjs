import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';

const E=engine({population:false}),B=E.defaultVehicle;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const spawn=E.fresh(B),origin=E.locate(spawn.x,spawn.y,spawn.a);

// Homes have real graph access and driveways, rather than painted entrances.
assert.equal(E.housingRoutes.length,12);
assert.equal(E.urbanSites.filter(s=>s.home).length,72);
assert.equal(E.wasteBins.length,144);
for(const route of E.housingRoutes){
 for(const [i,leg] of route.legs.entries()){
  const next=route.legs[(i+1)%route.legs.length];
  assert.equal(E.direct(E.roads[leg.road],leg.dir).to,E.direct(E.roads[next.road],next.dir).from);
 }
 for(const stop of route.stops)assert.ok(E.wasteBins[stop.bin]&&E.wasteBins[stop.bin+1]);
}
for(const site of E.urbanSites.filter(s=>s.home)){
 const road=E.roads.find(r=>r.feature.siteId===site.id&&r.feature.homeDrive);
 assert.ok(road&&road.width===4.2&&site.spaces.length===1);
 const target=E.gpsTarget(site.targetX,site.targetY,B);
 assert.ok(E.gpsPlan(origin,target,B),'home must be reachable: '+site.label);
 for(const b of site.buildings)for(const [x,y] of [[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]]){
  assert.ok(!E.roadsNear(x,y,15).some(r=>E.projection(r,x,y).dist<r.width/2+1),'house overlaps a carriageway');
 }
}
for(const r of E.roads.filter(r=>r.feature.homeStreet)){
 const p=E.lane(r,1,r.len/2,0);
 assert.ok(!E.roadsNear(p.x,p.y,10).some(b=>b!==r&&!b.feature.homeStreet&&Math.abs(Math.sin(b.a-r.a))<.01&&E.projection(b,p.x,p.y).dist<1),'residential street overlaps an older road');
}
console.log('PASS 72 accessible homes, 12 connected collection loops, 144 bins and no duplicate carriageways');

// Preserve road position, progress, mission targets and traffic on the v4 map.
const changed=[...E.urbanSplits.values()];let migrations=0;
for(let i=0;i<changed.length;i+=19){
 const {old,pieces}=changed[i];
 for(const dir of [1,-1])for(const fraction of [.15,.5,.85]){
  const u=old.len*fraction,part=pieces.find(p=>u<=p.end+1e-6)||pieces.at(-1),along=(u-part.start)/(part.end-part.start)*part.r.len;
  const pose=E.lane(old,1,u,dir*old.width*.25),saved={...pose,a:E.ang(old.a+(dir===1?0:Math.PI)),fuel:24,dist:15200,bank:275,mission:{id:1,target:{road:old.id,u}},nearTraffic:[['v4-car','car',old.id,dir,dir===1?u:old.len-u,3]]};
  // A v5 street may have been split again by the later junction redesign.
  const change=E.junctionChanges.get(part.r.id);
  const oldU=change?(u-part.start)/(part.end-part.start)*change.old.len:along;
  const section=change?.pieces.find(p=>oldU<=p.end+1e-6)||change?.pieces.at(-1);
  const finalRoad=section?.r||part.r,finalU=section?(oldU-section.start)/(section.end-section.start)*finalRoad.len:along;
  const original=JSON.stringify(saved),result=E.migrateRoadGeometry(saved,4),expected=E.lane(finalRoad,1,finalU,dir*old.width*.25);
  assert.ok(distance(result,expected)<.01,'migrated road pose '+old.id);
  assert.ok(Math.abs(E.ang(result.a-finalRoad.a-(dir===1?0:Math.PI)))<1e-6);
  assert.deepEqual([result.fuel,result.dist,result.bank],[24,15200,275]);
  assert.equal(result.mission.target.road,finalRoad.id);assert.ok(Math.abs(result.mission.target.u-finalU)<.01);
  assert.equal(result.nearTraffic[0][0],'v4-car');assert.equal(result.nearTraffic[0][2],finalRoad.id);
  assert.equal(JSON.stringify(saved),original,'migration must not mutate the stored checkpoint');migrations++;
 }
}
console.log('PASS '+migrations+' v4 position, mission and traffic migrations without progress loss');

// Slow driving still receives gentle assistance, with manual input taking over.
const straight=E.roads.find(r=>!r.oneway&&!r.ramp&&!r.station&&!r.feature.parking&&!r.feature.closed&&r.len>1200&&r.width>=9);
for(const dir of [1,-1])for(const speed of [2,5,8,12]){
 const g=E.fresh(B),heading=E.direct(straight,dir).a;
 Object.assign(g,E.lane(straight,dir,200,straight.width*.25+.7),{a:E.ang(heading+.12),v:speed});
 let assisted=false;
 for(let i=0;i<120;i++){g.v=speed;E.step(g,{gas:true},.025,false);assisted||=g.laneAssist;assert.ok(!g.off);}
 assert.ok(assisted&&Math.abs(E.ang(g.a-heading))<.045&&Math.abs(E.projection(straight,g.x,g.y).side*dir-straight.width*.25)<.65,'low-speed lane aid at '+speed);
 E.step(g,{gas:true,left:true},.025,false);assert.equal(g.laneAssist,false);
}
console.log('PASS lane assistance below 50 km/h in both directions, with immediate manual takeover');

// Local walkers and cyclists keep their identity and move by physical distance
// at the former end-of-segment disappearance times.
{
 const road=E.roads.find(r=>r.len>80&&r.len<220&&!E.urbanSplits.has(r.id)&&E.roadsideProfile(r)?.sidewalk);
 const g={...E.lane(road,1,road.len/2),worldT:0},initial=E.walkersNear(g,450);
 let previous=initial.find(p=>p.road===road.id)||initial[0];assert.ok(previous);
 for(let i=1;i<=6000;i++){
  g.worldT=i*.1;const next=E.walkersNear(g,450).find(p=>p.id===previous.id);
  assert.ok(next&&distance(previous,next)<=next.v*.1+1e-5);previous=next;
 }
}
let trips=0,samples=0;
for(const route of E.cycleRoutes){
 assert.ok(route.length>=1000&&route.segments.every(s=>E.propertySegmentClear(s.A,s.B,null,1.3)));
 const ends=[route.segments[0],route.segments.at(-1)];
 for(const [i,end] of ends.entries()){
  const point=i?end.B:end.A;
  assert.ok(!E.locate(point.x,point.y,0,1.4));
  assert.equal(E.signs.filter(s=>s.cycleTrack&&Math.hypot(s.x-point.x,s.y-point.y)<6).length,2);
 }
 for(const dir of [1,-1]){
  const length=route.lanes[dir].at(-1),speed=4.25+route.id%4*.22,duration=length/speed+speed/1.25;
  const period=duration+37,count=Math.max(2,Math.round(route.length/320));
  const start=period-route.id*13-(dir<0?.51:.13)*period/count+.001;
  const startSeg=dir===1?ends[0]:ends[1],begin=dir===1?startSeg.A:startSeg.B;
  const g={...begin,worldT:start};
  let previous=E.cyclePathRidersNear(g,5).find(p=>p.route===route.id&&p.dir===dir&&p.progress<.1);
  assert.ok(previous);const seen=new Set(),id=previous.id;
  for(let t=.5;t<duration;t+=.5){
   Object.assign(g,{x:previous.x,y:previous.y,worldT:start+t});
   const next=E.cyclePathRidersNear(g,6).find(p=>p.id===id);
   assert.ok(next&&next.progress>previous.progress&&distance(previous,next)<=speed*.5+1e-5);
   assert.ok(E.cycleSegmentsNear(next.x,next.y,2).some(s=>s.route===route.id&&E.projection(s,next.x,next.y).dist<=1.31));
   seen.add(next.road);previous=next;samples++;
  }
  assert.ok(seen.size>=5&&length-previous.progress<.18);
  const end=dir===1?ends[1].B:ends[0].A;assert.ok(distance(previous,end)<1);
  assert.ok(!E.cyclePathRidersNear({...end,worldT:start+duration+1},15).some(p=>p.id===id));
  trips++;
 }
}
console.log('PASS '+trips+' complete one-way cycle trips, '+samples+' moving samples and continuous pedestrian streams');

// Actual customer departure, legal approach and reverse parking. Save in the
// middle of the manoeuvre and compare the rebuilt path and body pose.
const shop=E.urbanSites.find(s=>s.kind==='market'),slot=E.parkedCars.find(p=>p.site===shop.id),parking=E.fresh(B);
Object.assign(parking,{x:shop.x-70,y:shop.y-70,a:0,worldT:10});
const departure=E.beginParkingDeparture(parking,slot);assert.ok(departure);assert.ok(distance(E.npcPoint(departure),slot)<1e-6);
let previous=E.npcPoint(departure),maximum=0;
for(let i=0;i<4000&&departure.parkingTrip;i++){
 parking.worldT+=.05;E.parkingMove(parking,departure,.05);const p=E.npcPoint(departure);maximum=Math.max(maximum,distance(previous,p));previous=p;
}
assert.equal(departure.parkingTrip,null);assert.ok(maximum<=8.3*.05+.001);
let arrival=null;
for(const road of E.roadsNear(shop.x,shop.y,170).filter(r=>!r.feature.parking&&!r.feature.closed&&!r.station&&r.len>70)){
 for(const dir of road.oneway?[1]:[1,-1]){
  parking.traffic=[{id:'customer-arrival',kind:'car',road:road.id,dir,d:Math.min(road.len-15,35),v:4,wait:0,color:'#8ca4bb'}];
  arrival=E.beginParkingArrival(parking,slot);if(arrival)break;
 }if(arrival)break;
}
assert.ok(arrival,'recruit a real approaching car');let reversed=false,reloaded=false;
for(let i=0;i<6500&&!arrival.parkingFinished;i++){
 parking.worldT+=.05;E.parkingMove(parking,arrival,.05);reversed||=arrival.reversing;
 if(arrival.reversing&&!reloaded){
  const saved={...parking,nearTraffic:E.nearbyTrafficSave(parking)},copy=E.fresh(B);Object.assign(copy,{x:parking.x,y:parking.y,worldT:parking.worldT});
  E.restoreParkedDamage(copy,saved);E.restoreNearbyTraffic(copy,saved);
  const restored=copy.traffic.find(n=>n.id===arrival.id);assert.ok(restored?.parkingTrip);
  assert.ok(distance(E.npcPoint(restored),E.npcPoint(arrival))<1e-6);
  assert.ok(Math.abs(E.ang(E.npcHeading(restored)-E.npcHeading(arrival)))<1e-6);
  const {traffic,trafficRadius,event,weather,turnAssist,turnHeld,bendAssist,learners,farmActive,...state}=parking;
  const checkpoint={version:1,world:E.WORLD_VERSION,game:{...state,traffic:[],nearTraffic:E.nearbyTrafficSave(parking),schoolState:E.worldPopulationSave(parking),farmState:E.farmSave(parking)}};
  assert.ok(JSON.stringify(checkpoint).length<60000,'the actual parking checkpoint must fit the account save limit');reloaded=true;
 }
}
assert.ok(arrival.parkingFinished&&reversed&&reloaded);
assert.ok(E.parkedNear(slot.x,slot.y,2,parking).some(p=>p.id===slot.id&&p.color==='#8ca4bb'));
console.log('PASS physical shop departure, legal arrival, reverse parking and mid-manoeuvre reload');

// A refuse truck uses the real traffic integrator and empties both bins.
const route=E.housingRoutes[0],stop=route.stops[0],road=E.roads[stop.road],collection=E.fresh(B);
Object.assign(collection,E.lane(road,1,Math.min(road.len-1,stop.d+30),road.width/2+20),{a:road.a,worldT:10,emergencyNext:1e9});
const refuse={id:'garbage-test',kind:'garbage',model:'refuse',road:road.id,dir:1,d:stop.d,v:0,wait:3,route:0,routeIndex:route.legs.findIndex(l=>l.road===road.id),served:false,dwell:0,color:'#cda44a'};
collection.traffic=[refuse];let workers=0,lifted=false;
for(let i=0;i<300;i++){
 E.advanceWorld(collection,.05);collection.traffic=collection.traffic.filter(n=>n===refuse);
 workers=Math.max(workers,E.garbageWorkers(collection).length);lifted||=E.garbageBinPose(collection,E.wasteBins[stop.bin]).height>1;
}
assert.equal(workers,2);assert.ok(lifted&&collection.binEmptied?.[stop.bin]>10&&collection.binEmptied?.[stop.bin+1]>10);
assert.ok(refuse.served&&refuse.d>stop.d+2,'collection vehicle must leave its stop');
const wasteReload=E.fresh(B);wasteReload.worldT=collection.worldT;E.restoreParkedDamage(wasteReload,collection);assert.deepEqual(wasteReload.binEmptied,collection.binEmptied);
console.log('PASS actual refuse collection, two workers, lifted bins, departure and persisted collection state');

// A complete standstill dispatches assistance after about five seconds. The
// route is real drivable terrain and NPCs traverse it without teleporting.
const jam=E.fresh(B),loc=E.locate(jam.x,jam.y,jam.a),d=loc.dir===1?loc.u:loc.r.len-loc.u;
jam.traffic=[20,30].map((gap,i)=>({id:'stuck-'+i,kind:'car',road:loc.r.id,dir:loc.dir,d:d+gap,v:0,wait:3,blockedFor:10,color:'#829cab'}));
for(let i=0;i<96;i++){jam.worldT+=.05;E.roadSupportTick(jam,.05);}
assert.equal(jam.roadSupport.phase,'arrival');
for(let i=0;i<7;i++){jam.worldT+=.05;E.roadSupportTick(jam,.05);}
assert.equal(jam.roadSupport.phase,'cones');assert.equal(E.roadSupportView(jam).workers.length,5);
for(let i=0;i<82;i++){jam.worldT+=.05;E.roadSupportTick(jam,.05);}
assert.ok(E.roadSupportView(jam).open&&E.roadSupportView(jam).cones.length>0);
for(let i=0;i<240;i++){jam.worldT+=.05;E.roadSupportTick(jam,.05);}
const scene=E.roadSupportView(jam);assert.ok(scene.open);assert.equal(scene.cones.length,10);
let grass=0;
for(const p of scene.path.points){
 if(!E.locate(p.x,p.y,jam.a)){Object.assign(jam,p);assert.ok(E.drivableLocation(jam)?.detour);grass++;}
}
assert.ok(grass>5);
Object.assign(jam,E.lane(loc.r,loc.dir,d,loc.r.width/2+15));
const passing=jam.traffic.find(n=>n.supportPass);assert.ok(passing);
const checkpoint={...jam,nearTraffic:E.nearbyTrafficSave(jam)},copy=E.fresh(B);Object.assign(copy,{x:jam.x,y:jam.y,a:jam.a,worldT:jam.worldT});
E.restoreRoadSupport(copy,JSON.parse(JSON.stringify(jam.roadSupport)));E.restoreNearbyTraffic(copy,checkpoint);
assert.equal(copy.roadSupport.owner,passing.id);assert.ok(distance(E.npcPoint(copy.traffic.find(n=>n.id===passing.id)),E.npcPoint(passing))<1e-6);
previous=E.npcPoint(passing);maximum=0;let travelled=0;
for(let i=0;i<1400&&passing.supportPass;i++){
 E.advanceWorld(jam,.05);jam.traffic=jam.traffic.filter(n=>n.id.startsWith('stuck-'));
 const p=E.npcPoint(passing),delta=distance(previous,p);maximum=Math.max(maximum,delta);travelled+=delta;previous=p;
}
assert.ok(!passing.crashed&&!passing.supportPass&&travelled>30&&maximum<=3*.05+.001);
const ordinary=E.fresh(B);ordinary.traffic=jam.traffic.map(n=>({...n,v:0,blockedFor:0}));
for(let i=0;i<200;i++)E.roadSupportTick(ordinary,.05);
assert.equal(ordinary.roadSupport,undefined,'a normal stop must not dispatch a detour');
console.log('PASS five-second assistance arrival, five workers, ten cones, legal grass detour, physical passage and scene reload');

// Rebuilding an NPC curve after reload retains its actual original entry.
const incoming=E.roads.find(r=>r.len>80&&!r.ramp&&E.turnExit(r,1,1)&&!E.turnExit(r,1,1).r.ramp),out=E.turnExit(incoming,1,1);
const car={id:'mid-turn',kind:'car',road:incoming.id,dir:1,d:incoming.len-3,v:2,lateral:incoming.width*.25,color:'#8094a3'};
car.turn=E.turnConnector(incoming,1,out,car);assert.ok(car.turn);E.moveTurn(car,car.turn.length*.47);
const turning=E.fresh(B);Object.assign(turning,E.npcPoint(car),{worldT:100,traffic:[car]});
const restored=E.fresh(B);Object.assign(restored,{x:turning.x,y:turning.y,worldT:100});E.restoreNearbyTraffic(restored,{worldT:100,nearTraffic:E.nearbyTrafficSave(turning)});
assert.ok(distance(E.npcPoint(restored.traffic[0]),E.npcPoint(car))<1e-6);
console.log('PASS reload in the middle of a late-entry NPC turn without a position jump');

// Populate a collection route through the production birth scheduler, rather
// than only testing a manually inserted collection vehicle.
{
 const live=engine(),g=live.fresh(B),route=live.housingRoutes[0];g.worldT=100.45;
 const leg=route.legs[Math.floor(100.5/19)%route.legs.length],r=live.roads[leg.road],at=live.lane(r,leg.dir,r.len*.35);
 Object.assign(g,{x:at.x+65,y:at.y,emergencyNext:1e9});live.advanceWorld(g,.05);
 assert.ok(g.traffic.some(n=>n.id==='garbage-0'&&n.model==='refuse'),'collection truck must actually appear on its scheduled route');
 console.log('PASS production scheduler creates a real refuse truck on the housing route');
}
