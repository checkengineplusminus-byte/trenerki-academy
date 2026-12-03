import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';

const E = worldEngine({population: false});
const town = E.towns.find(t => t.name === 'Owidz');
const corner = E.nodes.find(n => Math.hypot(n.x - town.x - 800, n.y - town.y) < 1);
const sports = corner.edges.find(r => r.name === 'ul. Sportowa' && E.direct(r, r.A === corner ? 1 : -1).to.y < corner.y);
const sportsDir = sports.A === corner ? 1 : -1;
const side = E.direct(sports, sportsDir).to;
const craft = side.edges.find(r => r.name === 'ul. Rzemieślnicza · Owidz');
const main = corner.edges.find(r => r.name === 'Droga Leśna' && r.B === corner);
assert.equal(corner.edges.length, 4);
assert.equal(side.edges.length, 3);
assert.ok(sports.len > 40 && sports.len < 60);
assert.ok(craft.A === side && craft.oneway);
assert.ok(Math.abs(Math.cos(craft.a - sports.a)) < .10, 'side entrance is nearly square');
assert.ok(E.roadsNear(E.owidzPhone.x, E.owidzPhone.y, 30).every(r => E.projection(r,E.owidzPhone.x,E.owidzPhone.y).dist > r.width/2 + 2));

for(let i=1;i<E.owidzFootway.length;i++){
 const a=E.owidzFootway[i-1],b=E.owidzFootway[i];
 for(let step=0;step<=10;step++){
  const x=a.x+(b.x-a.x)*step/10,y=a.y+(b.y-a.y)*step/10;
  assert.ok(E.roadsNear(x,y,18).every(r=>E.projection(r,x,y).dist>=r.width/2+1.05));
 }
}
const g = E.fresh();
const whenGreen = [...Array(44).keys()].find(t => E.light(corner,t,main) === 'green' && E.light(corner,t+4,main) === 'green');
Object.assign(g, E.lane(main,1,main.len-17), {a:main.a, v:3, worldT:whenGreen, turnHelp:true});
E.signal(g,-1);
const turns = [];
let atSide = false;
for(let i=0; i<1400; i++) {
 const onSports = E.locate(g.x,g.y,g.a)?.r === sports;
 const at = E.projection(sports,g.x,g.y), remain = sportsDir === 1 ? sports.len - at.u : at.u;
 if(onSports && !atSide && !g.turnAssist && remain < 13){atSide=true;if(g.signal!==-1)E.signal(g,-1);}
 const steering = !turns.length || !!g.turnAssist || atSide;
 // Use the same press/release and throttle inputs as the player. Advance by wheel travel.
 E.step(g,{gas:g.v<4,left:steering},.025,false);
 if(g.turnAssist && turns.at(-1)!==g.turnAssist.outRoad) turns.push(g.turnAssist.outRoad);
 assert.ok(!g.off, 'left the pavement at '+g.dist.toFixed(1)+' m');
 if(E.locate(g.x,g.y,g.a)?.r===craft && !g.turnAssist && Math.abs(E.ang(g.a-craft.a))<.3)break;
}
assert.deepEqual(turns,[sports.id,craft.id]);
assert.equal(E.locate(g.x,g.y,g.a)?.r,craft);
assert.ok(g.dist>65, 'both turns used continuous, measured travel');

const old=E.migrateRoadGeometry({...E.fresh(),x:14786.75,y:21982.5,a:-2.22,ownedModels:['rysa-gt'],dist:1234},5);
assert.equal(E.locate(old.x,old.y,old.a)?.r,craft);
assert.deepEqual(old.ownedModels,['rysa-gt']); assert.equal(old.dist,1234);
console.log('PASS Owidz crossroads, offset one-way T, two consecutive left turns, roadside telephone clearance and legacy save.');
