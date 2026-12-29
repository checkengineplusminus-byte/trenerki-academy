import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const source=readFileSync(new URL('../public/academy/driving-world-engine.js',import.meta.url),'utf8');
const E=Function(source+';return worldEngine({population:false})')();
const player=createRequire(import.meta.url)('../public/academy/driving-player.js').create(E);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const road=E.roads.find(r=>!r.oneway&&!r.urban&&!r.motorway&&!r.expressway&&!r.station&&r.len>700&&!r.feature.roundabout&&!r.feature.parking&&!r.feature.closed);
const fresh=(r=road,dir=1,d=130)=>Object.assign(E.fresh(),E.lane(r,dir,d),{a:E.direct(r,dir).a});
const money=g=>[g.bank,g.finesPLN,g.legalPoints,g.score,g.career?.balance,g.tickets];
const snapshot=g=>JSON.parse(JSON.stringify(g.pursuit));

// Check both directions, including starts close to intersections and split roads.
const choices=E.roads.filter(r=>r.len>150&&!r.oneway&&!r.station&&!r.ramp&&!r.feature.roundabout&&!r.feature.closed&&!r.feature.parking&&!r.feature.pedestrian);
assert.ok(choices.length>=32);
for(let i=0;i<32;i++)for(const dir of [1,-1]){
 const r=choices[Math.floor(choices.length*i/32)],g=fresh(r,dir,i%2?55:r.len/2);
 assert.equal(E.pursuitActor(g),null);
 assert.ok(E.startPursuit(g));
 const before=E.pursuitActor(g);
 assert.ok(before?.police&&before.service===0&&before.kind==='emergency','marked patrol on road '+r.id);
 assert.ok(distance(g,before)>=15&&!E.playerContact(g,before,before.a,before.length,before.width));
 for(let k=0;k<20;k++)E.tickPolice(g,.025);
 const after=E.pursuitActor(g);
 assert.ok(distance(before,after)<=12.1&&Number.isFinite(after.a)&&after.v>=0);
 assert.ok(g.pursuit.distance<distance(g,before),'approach from behind on road '+r.id);
}

// A real idle world step moves a single patrol and eventually opens the
// existing inspection, with no imaginary laser reading, points or charge.
{
 const g=fresh(),wallet=money(g);
 assert.ok(E.startPursuit(g));
 const first=E.pursuitActor(g);
 assert.ok(E.pedestrianSceneBodies(g,first.x,first.y,8).some(o=>o.id===first.id));
 E.advanceWorld(g,.2);
 const second=E.pursuitActor(g);
 assert.ok(distance(first,second)>1);
 assert.ok(E.startPursuit(g));
 assert.deepEqual(E.pursuitActor(g),second);
 assert.ok(!g.traffic.some(n=>n.id===first.id));
 for(let i=0;i<150&&!E.policeHold(g);i++)E.advanceWorld(g,.05);
 assert.equal(g.policeStop?.entry.kind,'theft');
 assert.equal(g.pursuit.phase,'inspection');
 assert.equal(E.pursuitActor(g).v,0);
 assert.equal(E.releasePolice(g),false);
 const copy=fresh();
 assert.ok(E.restorePursuit(copy,snapshot(g)));
 assert.ok(E.policeHold(copy));
 for(const game of [g,copy]){
  for(let i=0;i<65;i++)E.tickPolice(game,.05);
  assert.ok(E.releasePolice(game));
  assert.equal(E.pursuitActor(game),null);
  assert.equal(game.pursuit,null);
  assert.ok(!E.policeHold(game));
  assert.deepEqual(money(game),wallet);
 }
}

// A player escaping on foot is pursued at their own position. The original
// vehicle stays parked, and its footprint still blocks the patrol's path.
{
 const g=fresh();E.startPursuit(g);assert.ok(player.exit(g).ok);
 for(let i=0;i<20;i++){player.step(g,{gas:true},.05);E.tickPolice(g,.05);}
 assert.ok(Math.abs(g.pursuit.distance-distance(g.playerAvatar,E.pursuitActor(g)))<1e-6);
 for(let i=0;i<150&&!E.policeHold(g);i++){
  E.tickPolice(g,.05);
  const p=E.pursuitActor(g);
  assert.ok(!E.playerContact(g,p,p.a,p.length,p.width));
 }
 assert.ok(E.policeHold(g)&&player.active(g));
}

// A yielded car in the same lane leaves a corridor. A blockade across the
// carriageway forces a stop instead. Neither may be driven through.
for(const blocked of [false,true]){
 const g=fresh(),obstacle=(id,side)=>({id,road:road.id,kind:'car',model:'polonez',dir:1,d:115,v:0,wait:0,lateral:side});
 g.traffic=[obstacle('stopped',road.width/4)];
 if(blocked)g.traffic.push(obstacle('other',-road.width/4),obstacle('centre',0));
 E.startPursuit(g);
 for(let i=0;i<145&&!E.policeHold(g);i++){
  E.tickPolice(g,.05);
  const patrol=E.pursuitActor(g);
  for(const n of g.traffic)assert.ok(!E.npcContact(patrol,{...E.npcPoint(n),a:E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)}));
 }
 assert.equal(E.policeHold(g),!blocked);
 if(blocked)assert.equal(E.pursuitActor(g).v,0);
}

// Reload mid-chase, keep moving on the same mapped road and lose contact.
// The event appears once, even when more simulation ticks follow.
{
 const g=fresh(),wallet=money(g);g.v=40;E.startPursuit(g);
 for(let i=1;i<=100;i++){
  Object.assign(g,E.lane(road,1,130+i*2));
  E.tickPolice(g,.05);
 }
 assert.ok(g.pursuit.lost>0&&g.pursuit.lost<8);
 const copy=fresh(road,1,330);copy.v=40;
 assert.ok(E.restorePursuit(copy,snapshot(g)));
 assert.equal(copy.pursuit.lost,g.pursuit.lost);
 assert.ok(distance(E.pursuitActor(g),E.pursuitActor(copy))<.01);
 for(let i=101;i<=260;i++){
  Object.assign(copy,E.lane(road,1,130+i*2));
  E.tickPolice(copy,.05);
 }
 assert.equal(copy.pursuit,null);assert.ok(!E.policeHold(copy));
 assert.equal(copy.events.filter(e=>e.msg.includes('Koniec pościgu')).length,1);
 assert.deepEqual(money(copy),wallet);
}

// Invalid save fields do not introduce unbounded paths, non-finite steering,
// arbitrary actor identities or a spurious inspection. Laser stops remain valid.
{
 const g=fresh();E.startPursuit(g);const s=snapshot(g);
 for(const bad of [null,{}, {...s,phase:'unknown'}, {...s,phase:'inspection',patrol:null},
  {...s,patrol:{...s.patrol,v:Infinity}}, {...s,patrol:{...s.patrol,x:-10}},
  {...s,trail:[{x:0,y:NaN}]}, {...s,trail:Array(257).fill({x:1,y:2})}]){
  assert.equal(E.restorePursuit(g,bad),false);assert.equal(E.pursuitActor(g),null);
 }
 g.practicalExamActive=true;assert.equal(E.startPursuit(g),false);
 g.practicalExamActive=false;E.startPursuit(g);
 const ticket={kind:'laser',measured:67,limit:50,pln:200,points:3};
 g.policeStop={phase:'requested',entry:ticket,elapsed:0};
 E.tickPolice(g,.05);assert.ok(E.policeHold(g));assert.equal(g.policeStop.entry,ticket);
 assert.equal(g.pursuit,null);assert.equal(E.startPursuit(g),false);
}
console.log('PASS: 64 directed road approaches, live patrol, on-foot pursuit, obstacle clearance, arrest, escape, reload and laser control.');
