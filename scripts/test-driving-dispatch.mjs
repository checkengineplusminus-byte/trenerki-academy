import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import dispatch from '../public/academy/driving-dispatch.js';
import player from '../public/academy/driving-player.js';
import shifts from '../public/academy/driving-shifts.js';
import '../public/academy/driving-street-visuals.js';

const E=engine({population:false}), P=player.create(E);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pose=(r,dir,u)=>({...E.lane(r,dir,dir===1?u:r.len-u),a:E.direct(r,dir).a});
const parked=(g,t)=>({...g,...pose(E.roads[t.road],t.dir,t.u)});
const busIndex=E.R.vehicles.findIndex(v=>v.cat==='D');
const minibus=E.R.vehicles.findIndex(v=>v.cat==='D1');
const moped=E.R.vehicles.findIndex(v=>v.type==='moped');
const car=E.defaultVehicle;
let plans=0,legs=0;
const visits=new Map();

// Spawn a parked test vehicle at a nearby routable location. Only walk the
// last metres on foot using real collision checks and movement controls.
function canWalk(t,goal,radius) {
  const r=E.roads[t.road],dir=t.dir||-Math.sign(E.projection(r,t.x,t.y).side);
  if(!E.gpsAllowed(r,dir,car))return false;
  for(const delta of [0,5,-5,9,-9,15,-15,24,-24]){
    const u=t.u+delta;
    if(u<5||u>r.len-5)continue;
    const g=Object.assign(E.fresh(),pose(r,dir,u));
    if(E.parkedCollision(g)||!P.exit(g).ok)continue;
    const p=g.playerAvatar;
    for(let n=0;n<650&&distance(p,goal)>radius;n++){
      const yaw=Math.atan2(goal.y-p.y,goal.x-p.x);
      if(!P.step(g,{viewYaw:yaw,forward:true,run:true},.1))break;
    }
    if(distance(p,goal)<=radius&&E.propertySegmentClear(p,goal,null,.14,false))return true;
  }
  return false;
}

function route(g,kind,seed,preferences) {
  const stops=dispatch.plan(E,g,kind,seed,preferences?.length,preferences);
  assert.equal(stops?.length,preferences?.length||(kind==='bus'?5:4),kind+' from '+g.x+', '+g.y);
  let p=g;
  plans++;
  for(const [i,t] of stops.entries()) {
    assert.ok(dispatch.valid(E,JSON.parse(JSON.stringify(t)),g.index));
    assert.ok(!dispatch.valid(E,{...t,x:t.x+30},g.index));
    assert.ok(!dispatch.valid(E,{...t,label:'<svg>'},g.index));
    const loc=E.locate(p.x,p.y,p.a),path=E.gpsPlan(loc,t,g.index,t.meters+1);
    assert.ok(path,t.label);
    assert.equal(Math.round(path.meters),t.meters);
    assert.equal(path.legs[0].dir,loc.dir);
    assert.equal(path.legs.at(-1).dir,t.dir);
    for(let k=1;k<path.legs.length;k++){
      const edge=l=>E.direct(E.roads[l.road],l.dir);
      assert.ok(E.gpsTransitionAllowed(edge(path.legs[k-1]),edge(path.legs[k])));
    }
    if(i)assert.ok(distance(t,p)>35);
    if(kind==='bus'){
      assert.equal(t.line,stops[0].line);
      assert.equal(t.dir,E.busStops[t.busId].dir);
      assert.equal(t.road,E.busStops[t.busId].road);
      assert.ok(distance(t,E.busStops[t.busId])<8);
    }else if(kind==='pizza'){
      if(!i)assert.ok(t.food);
      else{
        const h=E.homeAccesses[t.homeId];
        assert.equal(h.road,t.road);
        assert.equal(h.entryU,t.u);
        assert.equal(t.kind,'home');
        assert.ok(!stops.slice(1,i).some(q=>q.homeId===t.homeId));
      }
    }else if(preferences){
      assert.ok(t.kind===preferences[i]||preferences[i]==='warehouse'&&t.depot,t.label);
    }
    if(t.kind==='home'||['estate','mall','clinic','warehouse','retail'].includes(t.kind)){
      visits.set([t.road,t.u,t.dir].join('/'),t);
    }
    legs++;
    p=parked(g,t);
  }
  return stops;
}

// Check connected, forward travel across each chapter and both endings.
// GPS verification is independent of the manual driving controls.
for(const town of E.towns) {
  const p={x:town.x,y:town.y+450};
  const first=E.busStops.slice().sort((a,b)=>distance(a,p)-distance(b,p))[0];
  let g={...E.fresh(),...E.lane(E.roads[first.road],first.dir,first.d),a:E.direct(E.roads[first.road],first.dir).a};
  for(const [n,chapter] of shifts.chapters.entries()) {
    g.index=chapter.kind==='bus'?busIndex:car;
    const preferences=chapter.scenes?.map(s=>s[0]);
    const stops=route(g,chapter.kind,n*3,preferences);
    if(n===4)route(g,'story',n*3,['retail','warehouse','market']);
    if(n===5){
      const at=parked(g,stops[1]),radio=route(at,'story',15,['mall'])[0],residents=route(at,'story',16,['estate'])[0];
      assert.ok(distance(at,radio)>35&&distance(at,residents)>35&&distance(radio,residents)>35);
    }
    g=parked(g,stops.at(-1));
  }
  for(const seed of [0,1,2]){
    route({...g,index:minibus},'bus',seed);
    route({...g,index:moped},'pizza',seed);
  }
}
for(const site of [...E.villages.map(v=>v.site),121,126,E.airport.site]){
  const t=E.gpsSiteTarget(site,car),g={...E.fresh(),...pose(E.roads[t.road],1,t.u)};
  route({...g,index:busIndex},'bus',0);
  // Travelling out of a village puts a regional stop before the local loop.
  // Rejecting that long line must still let the player resume the village run.
  if(E.urbanSites[site].kind==='village'){
    const outbound={...g,index:busIndex,...pose(E.roads[t.road],-1,t.u)};
    assert.match(route(outbound,'bus',0)[0].line,/^W/);
  }
  route(g,'pizza',0);
  route(g,'story',0,['retail','market','estate']);
}
const spawn=E.fresh();
const options=kind=>new Set([0,1,2].map(i=>dispatch.plan(E,kind==='bus'?E.fresh(busIndex):spawn,kind,i).map(t=>t.road).join('/'))).size;
assert.equal(options('bus'),3);
assert.equal(options('pizza'),3);
assert.equal(dispatch.plan(E,{...spawn,x:-500},'bus'),null);
assert.equal(dispatch.plan(E,spawn,'pizza',0,0),null);
assert.ok(!dispatch.valid(E,{road:-1},car));

for(const t of visits.values()) {
  const dest=globalThis.DrivingStreetVisuals.point(E,t);
  assert.ok(canWalk(t,dest,2.5),t.label+' · '+t.road);
}
const caches=dispatch.caches(E);
assert.strictEqual(caches,dispatch.caches(E));
assert.equal(caches.length,40);
assert.ok(caches.some(t=>distance(spawn,t)<12));
assert.equal(new Set(caches.map(t=>t.clue)).size,caches.length);
for(const [id,t] of caches.entries()){
  assert.equal(t.id,id);
  assert.ok(E.roadsNear(t.x,t.y,20).every(r=>E.projection(r,t.x,t.y).dist>r.width*.5));
  assert.ok(E.propertySegmentClear(t,t,null,.38,false));
  assert.ok(canWalk(t,t,.5),t.label);
}
console.log('PASS',plans,'directed itineraries,',legs,'GPS stages,',visits.size,'accessible hand-offs,',caches.length,'walkable stashes');
