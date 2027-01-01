import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
import player from '../public/academy/driving-player.js';
import '../public/academy/driving-residents.js';
const E=worldEngine({population:false}),B=E.defaultVehicle,sites=E.roadsideSites,car=E.fresh(B);
const loc=E.locate(car.x,car.y,car.a),origin=E.direct(loc.r,loc.dir);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const close=(a,b,context)=>assert.ok(Math.abs(a-b)<.001,context);
const expected={fuel:100,restaurant:130,kiosk:20,shop:20,icecream:40};
assert.equal(E.stations.length,122);
assert.equal(E.stations.filter(st=>!st.roadside).length,22);
assert.equal(sites.length,310);
assert.equal(E.foodStops.length,130);
for(const [kind,n] of Object.entries(expected)){
 const a=sites.filter(s=>s.kind===kind);
 assert.equal(a.length,n);
 assert.ok(a.every((s,i)=>s.number===i+1));
}
assert.equal(new Set(sites.map(s=>s.entry.node)).size,sites.length);
assert.equal(new Set(sites.map(s=>s.label)).size,sites.length);
assert.equal(new Set(sites.flatMap(s=>s.roads)).size,3100);

// Do one directed search in each direction, using the legal turns from
// the game. A component check that ignores one-way signs is insufficient.
const key=q=>2*q.r.id+(q.dir===1?0:1);
function traverse(reverse){
 const visited=new Set([key(origin)]),queue=[origin];
 for(const current of queue){
  const n=reverse?current.from:current.to;
  for(const r of n.edges){
   const dir=(r.A===n?1:-1)*(reverse?-1:1);
   if(!E.gpsAllowed(r,dir,B))continue;
   const next=E.direct(r,dir),id=key(next);
   if(visited.has(id))continue;
   if(reverse?!E.gpsTransitionAllowed(next,current):!E.gpsTransitionAllowed(current,next))continue;
   visited.add(id);queue.push(next);
  }
 }
 return visited;
}
const forward=traverse(false),backward=traverse(true);
let parking=0,service=0,plans=0,samples=0;
for(const s of sites){
 const target=E.gpsSiteTarget(s.id,B),access=E.roads[s.accessRoad],r=E.roads[s.road],name=s.label;
 assert.equal(E.urbanSites[s.id],s);
 assert.ok(target&&target.site===s.id&&target.road===s.road,name);
 assert.equal(target.station,s.station);close(distance(s.lot,target),0,name);
 assert.ok(r.feature.siteAisle&&r.feature.siteId===s.id&&access.feature.siteId===s.id);
 assert.equal(access.A.id,s.entry.node);close(access.len,100,name);close(distance(s.lot,s.entry),127,name);
 assert.equal(s.roads.length,10);assert.equal(s.signs.length,2);
 const staticBodies=E.fixedStreetBodies(s.lot.x,s.lot.y,185);
 for(const [i,sign] of s.signs.entries()){
  assert.equal(sign.side,-s.signs[1-i].side);
  const main=E.roads[sign.road],from=E.direct(main,sign.dir);
  assert.ok(!main.feature.parking&&!main.feature.closed&&!main.oneway&&!main.ramp&&!main.motorway&&!main.expressway);
  assert.equal(from.to.id,s.entry.node);
  assert.equal(E.turnExit(main,sign.dir,sign.side)?.r.id,s.accessRoad,name+" turn signal");
  const driver=E.fresh(B);
  Object.assign(driver,E.lane(main,sign.dir,main.len-13),{a:sign.a,v:5,signal:sign.side});
  assert.ok(E.junctionPreview(driver).some(q=>q.outRoad===s.accessRoad),name+' turn preview');
  assert.ok(sign.d>=40&&sign.d<=100);
  const p=E.projection(main,sign.x,sign.y);
  assert.ok(p.dist>main.width/2+2,name);
  close(sign.dir===1?main.len-p.u:p.u,sign.d,name);
  const plan=E.gpsPlan({r:main,dir:sign.dir,u:p.u},target,B,350);
  assert.ok(plan&&plan.legs[1].road===s.accessRoad&&plan.legs.at(-1).road===s.road,name+' entry');
  const exit=E.gpsPlan({r,dir:plan.legs.at(-1).dir,u:target.u},{road:main.id,u:p.u,dir:-sign.dir},B,350);
  assert.ok(exit&&exit.legs.at(-2).road===s.accessRoad,name+' exit');
  plans+=2;
 }
 for(const id of s.roads){
  const q=E.roads[id];
  assert.ok(E.propertySegmentClear(q.A,q.B,null,q.width/2,false),name+' water/structure');
  for(const dir of [-1,1]){
   const edge=E.direct(q,dir);
   assert.ok(forward.has(key(edge))&&backward.has(key(edge)),name+' reachability');
   for(let d=1;d<q.len;d+=4){
    const p=E.lane(q,dir,d);
    assert.ok(E.locate(p.x,p.y,edge.a)&&!E.railCorridor(p.x,p.y),name+' rail/surface');
    Object.assign(car,p,{a:edge.a});
    for(const b of staticBodies){
     if(distance(b,p)>16)continue;
     assert.ok(!E.playerContact(car,b,b.a,b.length,b.width),name+' obstacle '+b.id+' on '+id);
    }
    samples++;
   }
  }
 }
 if(s.station){
  const station=E.stations.find(st=>st.n===s.station),geo=E.cpnGeometry(station);
  assert.ok(station.roadside&&r.station&&geo.shop&&geo.pumps.length===2,name);
  assert.deepEqual(E.gpsTarget(station.x,station.y,B,station.n),target);
  const ruralDistance=Math.min(...[...E.villages,...E.hamlets].map(v=>distance(v,s.lot)));
  assert.ok(ruralDistance<3800,name+' rural station');
  for(const u of geo.pumps){
   Object.assign(car,geo.at(u,-1.8),{a:E.ang(r.a+Math.PI),v:0,fuel:20});
   assert.ok(E.atStation(car)&&E.refuel(car)&&car.fuel>20,name+' pump '+u);
   car.v=2;assert.ok(!E.atStation(car));service++;
  }
 }else{
  assert.ok(s.buildings.length===1&&s.facade&&s.spaces.length===9,name);
  assert.ok(staticBodies.some(b=>b.wall&&distance(b,s.facade)<.01));
  for(const slot of s.spaces){
   const destination=E.locate(slot.cx,slot.cy,slot.a);
   assert.ok(destination?.r===r,name+' parking surface');
   if(!slot.occupied)parking++;
  }
 }
}
console.log('PASS roadside sites',JSON.stringify({sites:sites.length,plans,samples,parking,service}));

const P=player.create(E),g=E.fresh(B),shop=E.frogShops[0],poi=E.gpsSiteTarget(shop.id,B);
const daily=globalThis.DrivingDaily.create(E,null,true),scene=globalThis.DrivingDaily.polandSites(E);
E.registerStreetActors(daily.contact,daily.parking,(_,p)=>daily.react(g,p),daily.horn,daily.solids,null,scene.places);
assert.deepEqual(scene.places[80].target,{...poi,poland:81});
assert.equal(E.frogShops.length,1);
assert.equal(shop.label,'Pod Żabką · Owidz');
assert.ok(!sites.includes(shop)&&E.urbanSites.includes(shop));
assert.equal(E.frogEntrance(shop.facade.x,shop.facade.y),null);
assert.equal(E.frogEntrance(g.x,g.y),null);
const route=E.gpsPlan(E.locate(g.x,g.y,g.a),poi,B);
assert.ok(route&&route.meters<30,'GPS from starting point');
assert.equal(route.legs.at(-1).dir,-1);
assert.ok(E.locate(shop.bay.x,shop.bay.y,-Math.PI/2)?.forecourt);
assert.ok(E.footpathAt(shop.door.x,shop.door.y));
Object.assign(g,{x:shop.bay.x,y:shop.bay.y,a:-Math.PI/2,v:0});
assert.ok(P.exit(g).ok);
const walkTo=(x,y)=>{
 const p=g.playerAvatar;
 for(let j=0;j<200&&Math.hypot(p.x-x,p.y-y)>.08;j++){
  P.step(g,{moveX:(x-p.x)*7,moveY:(y-p.y)*7},.1);
 }
 assert.ok(Math.hypot(p.x-x,p.y-y)<.08,'blocked at '+p.x+', '+p.y);
};
walkTo(g.playerAvatar.x,shop.bay.y-3.8);
walkTo(shop.walk[0].x,shop.bay.y-3.8);
for(const p of shop.walk)walkTo(p.x,p.y);
assert.equal(E.frogEntrance(g.playerAvatar.x,g.playerAvatar.y),shop);
for(let i=0;i<40;i++)P.step(g,{moveX:1,moveY:0},.1);
assert.ok(g.playerAvatar.x<shop.facade.x-shop.facade.width/2,'cannot walk through the storefront');
assert.equal(E.frogEntrance(g.playerAvatar.x,g.playerAvatar.y),shop);
console.log('PASS Pod Żabką GPS, lay-by, pavement, entry zone and wall collision');
