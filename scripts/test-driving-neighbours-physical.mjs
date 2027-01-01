import assert from 'node:assert/strict';
import fs from 'node:fs';
import engine from '../public/academy/driving-world-engine.js';
import careers from '../public/academy/driving-careers.js';
import dispatch from '../public/academy/driving-dispatch.js';
import jobs from '../public/academy/driving-shifts.js';
import player from '../public/academy/driving-player.js';
import paint from '../public/academy/driving-paint.js';
import '../public/academy/driving-residents.js';
import '../public/academy/driving-street-visuals.js';

const E=engine({population:false}),V=globalThis.DrivingStreetVisuals;
const S=careers.shifts=jobs.attach(E,careers,dispatch,V),P=player.create(E);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const coords=p=>[p.x.toFixed(2),p.y.toFixed(2)].join(', ');
const counts={routes:0,contacts:0,samples:0,steps:0};
const seen=new Set();

// Include the same trees, benches, people, shops, road crews and parked
// vehicles as the live page. Avoid maintaining copies of their coordinates.
globalThis.drivingPaint=paint;
const page=fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
function section(from,to){
  const start=page.indexOf(' function '+from+'(');
  const end=page.indexOf(to,start+1);
  assert.ok(start>=0&&end>start,from);
  return page.slice(start,end);
}
const {localScenery,estateLife,roadCrewNear}=new Function('E',
  'const terrainCache=new Map(),estateWalkCache=new Map();'+section('citizenHash','\n')+
  section('localScenery',' function registeredWalkers(')+section('terrainTile',' function terrainTufts(')+
  section('estateWalkPose',' function roadSupportCrew(')+'return {localScenery,estateLife,roadCrewNear};')(E);
const daily=globalThis.DrivingDaily.create(E);
let barrier=null;
E.registerStreetActors((g,r)=>[
  ...V.people(g,r),...roadCrewNear(g,r),...estateLife(g,r).people,
  ...E.beachPopulationNear(g,r).people,...daily.contact(g,r)
],daily.parking,null,daily.horn,(g,r)=>[...V.solids(g,r),...daily.solids(g,r),...(barrier?[barrier]:[])],
localScenery,globalThis.DrivingDaily.polandSites(E).places,paint.shops(E));

function draw(g){
  // Run the same actor/fixture registration as the renderer without rasterising.
  const walker=g.playerAvatar||null;
  V.draw({E,g,walker,pose:walker||g,streetFrame:daily.snapshot(g),visualT:g.worldT,visibleVolume:()=>false,
    queueObject(){},pedestrian(){}},S.visual(g),[]);
}
function tick(g,dt=.2){
  g.worldT+=dt;
  S.tick(g,dt,false);
}
function drive(g,t){
  assert.ok(dispatch.valid(E,t,g.index));
  const nav=E.gpsPlan(E.locate(g.x,g.y,g.a),t,g.index,2001);
  assert.ok(nav,'No valid forward GPS path');
  assert.equal(nav.legs.at(-1).dir,t.dir);
  for(const leg of nav.legs){
    const r=E.roads[leg.road],a=E.direct(r,leg.dir).a;
    for(let d=leg.start;d<leg.end;d+=2){
      const p=E.lane(r,leg.dir,d);
      g.dist+=distance(g,p);
      Object.assign(g,p,{a,v:10});
      tick(g);
      counts.samples++;
    }
  }
  Object.assign(g,{x:t.x,y:t.y,a:E.direct(E.roads[t.road],t.dir).a,v:0});
  tick(g);
  draw(g);
}
function geometry(g,t){
  const {mark,at}=S.inspect(g);
  assert.ok(at&&mark,'Missing pedestrian contact');
  const people=V.people(g,55),target=people.filter(p=>distance(p,mark)<.01);
  assert.equal(target.length,1,'Expected one mission actor at '+coords(mark));
  const actor=target[0];
  assert.ok(people.every(p=>p===actor||distance(p,actor)>.66),'Two supplied actors overlap');
  const road=E.roads[t.road];
  assert.ok(Math.abs(E.projection(road,mark.x,mark.y).side)>road.width/2+.4);
  assert.ok(!E.railCorridor(mark.x,mark.y));
  assert.ok(!E.parkedCollision(g));
  assert.ok(E.propertySegmentClear(t,mark,null,.34,false));
  // The first bodies in the scene represent the player's own vehicle.
  const bodies=E.walkingBodies(g,g.x,g.y,25);
  const model=bodies.find(b=>b.id===actor.id&&b.person);
  assert.ok(model,'Actor not registered with walking collision checks');
  assert.ok(distance(model,mark)<.15,'The crowd moved the actor away from '+coords(mark)+' to '+coords(model));
  for(const b of bodies.slice(E.playerBodies(g).length)){
    assert.ok(!E.playerContact(g,b,b.a,b.length,b.width),'Car hit '+b.id+' at '+coords(b));
    if(b!==model)assert.ok(E.pedestrianClearance(mark,b)>=.30,'Actor overlaps '+b.id+' at '+coords(b));
  }
  counts.contacts++;
}
function walk(g,goal,radius){
  const p=g.playerAvatar;
  for(let n=0;n<100&&distance(p,goal)>radius;n++){
    const viewYaw=Math.atan2(goal.y-p.y,goal.x-p.x);
    if(!P.step(g,{viewYaw,forward:true,run:true},.1))break;
    counts.steps++;
  }
  assert.ok(distance(p,goal)<=radius,'Walk blocked at '+coords(p)+' towards '+coords(goal));
}
function contact(g,t){
  geometry(g,t);
  const {mark}=S.inspect(g);
  const exit=P.exit(g);
  assert.ok(exit.ok,exit.reason);
  const car=E.playerBodies(g)[0];
  const at=(u,v)=>E.orientedPoint(car.x,car.y,car.a,u,v);
  const side=car.width/2+.64,front=car.length/2+.78;
  // Left-hand driver exits into the lane. Walk around the nose of the car.
  if(distance(g.playerAvatar,at(0,-side))<distance(g.playerAvatar,at(0,side))){
    walk(g,at(front,-side),.2);
    walk(g,at(front,side),.2);
  }
  walk(g,mark,2.2);
  draw(g);
  assert.ok(S.inspect(g).ready,'Stopped within conversation range but interaction disabled');
  assert.ok(!S.act(g,'invalid').ok);
  // A temporary fence between two people within interaction range must
  // prevent a handoff. Removing it must restore the exact same task.
  if(counts.contacts===1){
    const {s,p,mark:goal}=S.inspect(g);
    barrier={id:'qa-fence',x:(p.x+goal.x)/2,y:(p.y+goal.y)/2,a:Math.atan2(goal.y-p.y,goal.x-p.x),
      length:.15,width:1,height:1.2,v:0,occluderKind:'fixture'};
    assert.ok(S.inspect(g).obstructed);
    assert.equal(S.act(g,'activity',s.activity).ok,false);
    barrier=null;
    assert.ok(S.inspect(g).ready);
  }
  let result;
  for(let n=0;n<8;n++){
    const {s}=S.inspect(g);
    result=s.r?S.act(g,'reply',s.r.correct):s.activity?S.act(g,'activity',s.activity):S.act(g);
    assert.ok(result.ok,result.reason);
    if(!result.continue)break;
  }
  assert.ok(result.finished||result.target);
  draw(g);
  walk(g,at(0,side),.4);
  const entered=P.enter(g);
  assert.equal(entered.code,'inside',entered.reason);
}
// Replan when a saved car occupies the stopping point or the actor's
// position, including a narrow obstruction between the car and the actor.
{
  const g=Object.assign(E.fresh(),{worldT:36000});
  const [t]=dispatch.neighbourhood(E,g,['meet']);
  const mark=V.point(E,t);
  for(const location of [t,mark,{x:(t.x+mark.x)/2,y:(t.y+mark.y)/2}]){
    const obstruction={...location,id:'qa-parked',kind:'car',model:'126p',a:g.a};
    const [alternative]=dispatch.neighbourhood(E,{...g,streetParked:[obstruction]},['meet']);
    assert.ok(distance(alternative,t)>2);
    const body={...obstruction,length:E.actorLength(obstruction),width:E.actorWidth(obstruction)};
    assert.ok(E.pedestrianClearance(V.point(E,alternative),body)>.34);
    assert.ok(!E.npcContact({...alternative,a:g.a,length:4.6,width:1.9},body));
  }
}
for(const kidsMode of [true,false]){
  const g=Object.assign(E.fresh(),{kidsMode,freeDrive:true,career:careers.initial(),worldT:36000});
  careers.welcome(g);
  const entries=jobs.available(g);
  assert.deepEqual(entries,kidsMode?jobs.neighbours:jobs.adults);
  assert.equal(entries.length,14);
  const other=kidsMode?jobs.adults:jobs.neighbours;
  for(const h of other)assert.equal(S.start(g,'help:'+h.id,0).ok,false);
  for(const reply of [0,1])for(const h of entries){
    const id=[kidsMode?'junior':'adult',h.id,reply].join('/');
    let where='starting at '+coords(g);
    try{
      const started=S.start(g,'help:'+h.id,reply);
      assert.ok(started.ok,started.reason);
      const stops=jobs.live(g).stops;
      assert.equal(stops.length,h.routes[reply].length);
      for(const [i,t] of stops.entries()){
        where='step '+(i+1)+' '+t.label+' ('+coords(t)+'), road '+t.road;
        assert.equal(jobs.live(g).step,i);
        drive(g,t);
        contact(g,t);
      }
      assert.equal(jobs.live(g),null);
      seen.add(id);counts.routes++;
    }catch(error){throw new Error(id+' · '+where+' · '+error.message,{cause:error});}
  }
}
assert.equal(seen.size,56);
console.log('Physical neighbourhood QA',counts);
