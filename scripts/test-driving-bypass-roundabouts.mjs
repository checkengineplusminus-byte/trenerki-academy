import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E=worldEngine({population:false}),B=E.defaultVehicle;
const rings=E.roundabouts.filter(q=>q.bypass);
assert.equal(rings.length,48);
const reported=rings.find(q=>Math.hypot(q.x-14000,q.y-22600)<.01);
assert.ok(reported,'reported Owidz 701 km 5.9 gateway');
let approaches=0,routes=0,frames=0;
for(const q of rings){
 const arcs=E.roads.filter(r=>r.ring?.q===q);
 assert.ok(q.approaches.length>=5&&q.splitters.length>=4);
 assert.equal(E.locate(q.x,q.y,0),null,'central island has no drivable shortcut');
 for(const arc of arcs){
  assert.ok(arc.oneway&&!E.gpsAllowed(arc,-1,B));
  assert.ok(E.roads.some(r=>r.ring?.q===q&&r.A===arc.B));
 }
 for(const [i,arm] of q.approaches.entries()){
  const road=E.roads[arm.road],node=E.direct(road,arm.dir).to;
  assert.equal(node.edges.length,3,'one arm and the two directions of the ring at each mouth');
  assert.equal(E.rule(road,arm.dir),'yield');
  for(const code of ['A-7','C-12'])assert.ok(E.signs.some(s=>s.r===road&&s.dir===arm.dir&&s.code===code&&E.signSiteClear(s)),code+' at '+road.id);
  const exit=q.approaches[(i+Math.floor(q.approaches.length/2))%q.approaches.length],out=E.roads[exit.road];
  const u=arm.dir===1?Math.max(0,road.len-30):Math.min(30,road.len),targetU=exit.dir===1?Math.max(0,out.len-25):Math.min(25,out.len);
  const route=E.gpsPlan({r:road,dir:arm.dir,u},{road:out.id,u:targetU,...E.lane(out,1,targetU,0),label:'Przeciwległy wylot'},B);
  assert.ok(route&&route.legs.some(l=>E.roads[l.road].ring?.q===q),'GPS must circulate at '+q.name);
  assert.ok(route.legs.every(l=>!E.roads[l.road].feature.roundabout||l.dir===1));routes++;approaches++;
 }
 const first=arcs[0],g=E.fresh(B);Object.assign(g,E.ringPose(first,first.len/2),{v:5,worldT:0});
 let angle=Math.atan2(g.y-q.y,g.x-q.x),lap=0;
 const sectors=new Set();
 for(let i=0;i<2400&&lap<2*Math.PI;i++){
  const before={x:g.x,y:g.y};E.step(g,{gas:true},.025,false);
  const next=Math.atan2(g.y-q.y,g.x-q.x),delta=E.ang(angle-next);
  assert.ok(delta>=-1e-7&&delta<.04&&!g.off);
  assert.ok(Math.hypot(g.x-before.x,g.y-before.y)<=Math.abs(g.v)*.025+1e-6);
  const sector=arcs.find(r=>(r.ring.start-next+4*Math.PI)%(2*Math.PI)<=r.ring.sweep+.00001);
  if(sector)sectors.add(sector.id);angle=next;lap+=delta;frames++;
 }
 assert.ok(lap>=2*Math.PI&&sectors.size===arcs.length,'complete physical lap at '+q.name);
}
let saves=0,connectors=0,articulatedFrames=0;
const changed=[...E.bypassGeometry.values()].filter(old=>E.gpsAllowed(E.roads[old.id],1,B)&&E.gpsAllowed(E.roads[old.id],-1,B)&&!old.station&&!old.feature.parking);
for(let i=0;i<64;i++){
 const old=changed[(i*53)%changed.length],dir=i%2?1:-1,d=old.len*(.10+(i%5)*.16),p=E.lane(old,dir,d);
 const state={...E.fresh(B),...p,a:E.direct(old,dir).a,bank:801,dist:12345,fuel:36.8,earned:350,gameLost:22,mission:{id:1,category:'B',phase:'drive',start:12000,seen:true,target:{road:old.id,u:old.len*.7,...E.lane(old,1,old.len*.7,0)}}};
 state.npcRecovery=[{wreck:{id:"saved-wreck-"+i,kind:"car",road:old.id,...p,a:state.a},plan:{road:old.id,dir,center:d,...p,a:state.a,reverse:0},elapsed:9.5,departed:0,at:12}];
 const saved=structuredClone(state),now=E.migrateRoadGeometry(state,i%2?5:6),loc=E.locate(now.x,now.y,now.a);
 assert.deepEqual(state,saved,'migration does not mutate its input');
 for(const key of ['bank','dist','fuel','earned','gameLost'])assert.equal(now[key],state[key]);
 assert.ok(loc&&loc.r.id===old.id,'save stays on the corresponding approach');
 assert.equal(now.npcRecovery[0].wreck.id,state.npcRecovery[0].wreck.id);assert.equal(now.npcRecovery[0].elapsed,9.5);
 assert.ok(E.locate(now.npcRecovery[0].wreck.x,now.npcRecovery[0].wreck.y,now.npcRecovery[0].wreck.a));
 assert.equal(now.mission.start,state.mission.start);assert.ok(E.gpsPlan(loc,now.mission.target,B));
 assert.equal(E.migrateRoadGeometry(now,E.ROAD_GEOMETRY_REVISION),now);saves++;
 const q=rings[i%rings.length],a=q.approaches[i%q.approaches.length],road=E.roads[a.road],entry=E.direct(road,a.dir).to;
 const ring=entry.edges.find(r=>r.feature.roundabout&&r.A===entry);
 for(const kind of ['car','bus']){
  const n={kind,road:road.id,dir:a.dir,d:road.len-Math.min(7.5,road.len*.43)};
  const connector=E.turnConnector(road,a.dir,E.direct(ring,1),n);assert.ok(connector);
  for(let k=0;k<=32;k++){
   const p=E.turnPoint(connector,connector.length*k/32);
   assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>E.roundaboutGeometry(q).inner-2.4,'entry avoids the raised island');
   assert.ok(E.roadsNear(p.x,p.y,15).some(r=>E.projection(r,p.x,p.y).dist<=r.width/2+.1),'entry stays on pavement');
  }
  connectors++;
 }
}
const longVehicles=E.R.vehicles.map((v,index)=>({v,index})).filter(({v})=>['B+E','C+E','D','D+E','T'].includes(v.cat));
for(const {v,index} of longVehicles){
 const q=rings[index%rings.length],arc=E.roads.find(r=>r.ring?.q===q),g=E.fresh(index);
 Object.assign(g,E.ringPose(arc,arc.len/2),{v:4});
 for(let i=0;i<1600;i++){
  E.step(g,{gas:true},.025,false);
  assert.ok(!g.off&&!g.trailerState?.blocked,v.cat+' drives around the island');
  for(const body of E.combinationBodies(g,v,g.trailerState)){
   for(const u of [-body.length/2,body.length/2])for(const side of [-body.width/2,body.width/2]){
    const point=E.orientedPoint(body.x,body.y,body.a,u,side);
    assert.ok(Math.hypot(point.x-q.x,point.y-q.y)>E.roundaboutGeometry(q).inner-2.4-.4,v.cat+' body clears the raised island');
   }
  }
  articulatedFrames++;
 }
}
assert.ok(E.busRoutes.every(r=>r.legs.every((l,i)=>E.direct(E.roads[l.road],l.dir).to===E.direct(E.roads[r.legs[(i+1)%r.legs.length].road],r.legs[(i+1)%r.legs.length].dir).from)));
assert.equal(E.busRoutes.length,72);assert.equal(E.cycleRoutes.length,60);
console.log('PASS bypass roundabouts',JSON.stringify({rings:rings.length,approaches,routes,physicalLapFrames:frames,saves,connectors,busRoutes:E.busRoutes.length,cycleRoutes:E.cycleRoutes.length,articulatedFrames}));
