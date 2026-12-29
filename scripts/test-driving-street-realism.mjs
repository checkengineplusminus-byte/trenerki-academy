// The world uses metres throughout. Test the same clock and collision helpers
// as free drive without exposing test controls on the public page.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import Player from '../public/academy/driving-player.js';
const read=path=>readFileSync(new URL('../public/academy/'+path,import.meta.url),'utf8');
const source=read('driving-world-engine.js').replace('return {GAME_LICENCE_POINTS,',
 'return {localActors,playerPedestriansNear,patrolSight,patrolBrakingSpeed,GAME_LICENCE_POINTS,');
const E=new Function(source+';return worldEngine({population:false})')(),P=Player.create(E);
const road=E.roads.find(r=>!r.oneway&&!r.urban&&!r.motorway&&!r.expressway&&!r.station&&r.len>700&&!r.feature.roundabout&&!r.feature.parking&&!r.feature.closed);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function fresh(dir=1,d=180){return Object.assign(E.fresh(),E.lane(road,dir,d),{a:E.direct(road,dir).a,worldT:36000});}
function stand(g,p){
 g.playerAvatar={version:1,outside:true,id:'player-avatar',...p,a:p.a??g.a,walkDistance:dist(g,p),parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
}
for(const d of [123,130,170,191,199.99,200,200.5]){
 const g=fresh();stand(g,E.lane(road,1,180+d));
 assert.equal(E.localActors(g).some(v=>v.playerAvatar),d<=P.walkRadius);
 assert.equal(E.playerPedestriansNear(g).length>0,d<=P.walkRadius);
}
// Parallel cars in the same bay aisle. Facing a different door must
// deliberately switch selection even when the original car is slightly closer.
for(const dir of [1,-1]){
 const g=fresh(dir),n={id:'other',kind:'car',model:'125p',road:road.id,dir,d:180,v:0,lateral:road.width/4+3.8};
 g.traffic=[n];const q=E.npcPoint(n);
 stand(g,{x:g.x*.55+q.x*.45,y:g.y*.55+q.y*.45,a:g.a-Math.PI/2});
 assert.equal(P.seatTarget(g),null);
 g.playerAvatar.a+=Math.PI;
 assert.equal(P.seatTarget(g)?.n,n);
}
// Two directions, two approach sides, eight road positions and both
// moving traffic and stopped traffic. The driver must leave a clear cab,
// move towards a safe verge, then look at the car and signal distress.
let movingDrivers=0;
for(const dir of [1,-1])for(const side of [-1,1])for(const speed of [0,8])for(let i=0;i<8;i++){
 const d=215+i*14,g=fresh(dir,d+25),n={kind:'car',id:'npc-'+i,road:road.id,d,dir,model:'125p',v:speed,color:'#285663',wait:0};
 const q=E.npcPoint(n);g.traffic=[n];g.bank=153;g.finesPLN=80;g.legalPoints=3;
 stand(g,{...E.orientedPoint(q.x,q.y,g.a,.4,side*(E.actorWidth(n)/2+.6)),a:g.a-side*Math.PI/2});
 const result=P.enter(g);
 assert.equal(result.code,'stolen');assert.equal(result.speed,speed);
 assert.equal(g.traffic.length,0);
 const [p]=E.streetWitnesses(g);assert.ok(p);
 assert.equal(p.outfitId,n.id);
 const origin={...p};
 for(let k=0;k<62;k++){
  const prior={...p};E.tickPolice(g,.05);
  assert.ok(dist(p,prior)<=.106);
  assert.ok(!E.playerContact(g,p,p.a,.55,.55));
 }
 assert.equal(p.walking,false);
 assert.equal(p.gesture,'protest');
 if(dist(p,origin)>.15)movingDrivers++;
 assert.deepEqual([g.bank,g.finesPLN,g.legalPoints],[153,80,3]);
 assert.ok(!JSON.stringify(g).includes('outfitId'),'temporary witnesses do not bloat the account checkpoint');
}
assert.ok(movingDrivers>=56,'drivers retreat when the verge is clear');
{
 const g=fresh(),b=fresh(1,148),block={...E.lane(road,1,167),a:road.a,length:7,width:2.6,height:3.1,v:0,occluderKind:'vehicle'};
 assert.equal(E.patrolSight(b,g,[]),true);
 assert.equal(E.patrolSight(b,g,[block]),false);
 assert.equal(E.patrolSight(b,g,[{...block,height:1.45}]),true);
 const dry=E.patrolBrakingSpeed({...b,v:18},[block],g,1),wet=E.patrolBrakingSpeed({...b,v:18},[block],g,.55);
 assert.ok(wet>0&&wet<dry&&dry<18);
 assert.equal(E.patrolBrakingSpeed({...b,v:18},[{...block,...E.lane(road,1,167,-road.width/4)}],g,1),Infinity);
}
{
 const g=fresh();E.startPursuit(g);
 for(let i=0;i<160&&!E.policeHold(g);i++)E.tickPolice(g,.05);
 assert.ok(E.policeHold(g));const officer=E.streetWitnesses(g).find(n=>n.officer);
 assert.ok(officer);const start=dist(officer,g);
 for(let i=0;i<63;i++){
  E.tickPolice(g,.05);
  assert.ok(!E.playerContact(g,officer,officer.a,.55,.55));
  assert.ok(!E.npcContact({...officer,length:.55,width:.55},E.pursuitActor(g)));
 }
 assert.ok(start-dist(officer,g)>2.5);
 assert.ok(E.releasePolice(g));
 assert.equal(E.streetWitnesses(g).some(n=>n.officer),false);
}
// A wall only cuts away if the camera-to-player sight line really enters
// that wall below its roof. Unrelated walls and distant houses stay visible.
const html=read('driving-world.html');
const behind=new Function(html.slice(html.indexOf(' function wallBehindPlayer('),html.indexOf(' function draw(elapsed='))+';return wallBehindPlayer;')();
const eye={x:0,y:0,z:5},person={x:7,y:0};
assert.equal(behind(eye,person,2,-1,3,2,6),true);
assert.equal(behind(eye,person,2,-1,3,2,.8),false);
assert.equal(behind(eye,person,2,2,3,2,6),false);
assert.equal(behind(eye,person,9,-1,3,2,6),false);
console.log('PASS: 64 driver reactions, camera walls, 200 m walking radius, door selection, patrol visibility, braking and officer inspection.');
