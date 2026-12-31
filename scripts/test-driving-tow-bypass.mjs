import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';

// Use the live directed road graph, vehicle footprints and workshop GPS.
// No renderer, save file, game clock or user input is required.
const E=engine({population:false});
const r=E.roads.find(r=>r.name==='Droga Północna'&&r.len>500&&!r.oneway&&!r.urban&&r.width>10);
assert.ok(r,'a long two-way lane is required for these manoeuvres');
const dt=.05;
const station=(road,d,dir=1)=>({...E.lane(road,dir,d),a:E.direct(road,dir).a});
const offset=(p,d,y=0)=>({...E.orientedPoint(p.x,p.y,p.a,d,y),a:p.a});
const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
let frames=0,restores=0;
function setup(id,{dir=1,bus=false,road=r}={}){
 const g=E.fresh(E.defaultVehicle),wreck={...station(road,196,dir),kind:bus?'bus':'car',id,model:bus?'autosan':'125p',dir,road:road.id};
 Object.assign(g,offset(wreck,-52),{v:0,traffic:[],worldT:10,npcRecovery:[]});
 const scene=E.createRecovery(g,wreck);
 assert.ok(scene.plan);assert.equal(scene.plan.reverse,14);
 g.npcRecovery=[scene];
 return {g,scene,wreck};
}
function verify(g,scene,prev){
 const truck=E.recoveryTruckPose(scene),actors=E.recoveryActors(g),body=actors.find(n=>n.kind==='tow');
 assert.ok(truck&&body&&[truck.x,truck.y,truck.a].every(Number.isFinite));
 assert.ok(gap(prev,truck)<.89,'no teleport between physics steps');
 for(const actor of actors){
  for(const player of E.playerBodies(g))assert.ok(!E.npcContact(actor,player),'player must stay clear of vehicle, load and ramps');
  for(const n of g.traffic)if(n.id!==scene.id){
   const q={...E.npcPoint(n),a:E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)};
   assert.ok(!E.npcContact(actor,q),'tow sweep hit '+n.id);
  }
 }
 if(scene.elapsed<4)assert.ok(!E.npcContact(body,actors.find(n=>n.id===scene.id)),'empty truck passed through its wreck');
 if(scene.bypass){
  assert.ok(Math.abs(E.ang(truck.a-prev.a))<.065,'no turn in place');
  assert.ok(gap(prev,truck)<=4.61*dt);
  assert.ok(!['boundary','water'].includes(E.landAt(truck.x,truck.y)));
  const drawn=E.recoverySceneView(g,scene).find(o=>o.n.kind==='tow');
  assert.ok(gap(drawn.p,truck)<1e-5,'physical and visible trucks diverged');
 }
 frames++;
 return truck;
}
function reload(g,scene){
 const before=E.recoveryTruckPose(scene),data=JSON.parse(JSON.stringify({worldT:g.worldT,npcRecovery:g.npcRecovery}));
 E.restoreRecoveryState(g,data);
 const restored=g.npcRecovery.find(s=>s.id===scene.id),after=E.recoveryTruckPose(restored);
 assert.ok(restored.bypass&&gap(before,after)<.001&&Math.abs(E.ang(after.a-before.a))<.001);
 restores++;
 return restored;
}
function run(g,scene,{accident=false,arrival=false,save=false}={}){
 const dock=scene.plan;
 let prev=E.recoveryTruckPose(scene),arrivalSide=0,departureSide=0,loaded=false,inSaved=false,outSaved=false,docked=false;
 for(let i=0;i<2200;i++){
  g.worldT+=dt;
  if(g.accident)E.tickAccident(g,dt,false);
  else E.recoveryTick(g,scene,dt);
  const next=verify(g,scene,prev);
  const side=Math.abs(-(next.x-dock.x)*Math.sin(dock.a)+(next.y-dock.y)*Math.cos(dock.a));
  if(scene.elapsed<4)arrivalSide=Math.max(arrivalSide,side);
  if(scene.elapsed>=4&&scene.elapsed<17){
   assert.ok(gap(next,dock)<.001&&Math.abs(E.ang(next.a-dock.a))<.001,'truck must be stationary and aligned throughout loading');
   docked=true;
  }
  if(scene.elapsed>=17){loaded=true;departureSide=Math.max(departureSide,side);}
  if(save&&scene.bypass&&side>1.2&&!g.accident){
   if(!loaded&&!inSaved){scene=reload(g,scene);inSaved=true;}
   if(loaded&&!outSaved){scene=reload(g,scene);outSaved=true;}
  }
  prev=next;
  if(scene.departed>=75&&!scene.bypass)break;
 }
 if(accident)assert.ok(!g.accident&&g.npcRecovery.some(s=>s.id===scene.id),'collision handover dropped a recovery run');
 if(arrival){assert.ok(arrivalSide>2.45,'no approach detour');assert.ok(docked);}
 if(save)assert.ok(inSaved&&outSaved);
 assert.ok(loaded&&departureSide>2.45,'no loaded detour');
 assert.ok(scene.departed>=75&&!scene.bypass,'must rejoin the workshop route');
}
// The stationary player is visible before dispatch: do not spawn closer
// on the other side, reverse through it, or skip the winch phase.
{
 const {g,scene,wreck}=setup('before');
 Object.assign(g,offset(scene.plan,7));
 g.npcRecovery=[];
 const dispatched=E.createRecovery(g,wreck);
 g.npcRecovery=[dispatched];
 assert.ok(dispatched.bypass&&dispatched.plan.reverse===14);
 run(g,dispatched,{arrival:true,save:true});
}
// A player incident dispatches a real truck. A new stationary obstruction
// appears only after dispatch. The same scene continues in NPC custody.
{
 const {g,wreck}=setup('player');
 g.npcRecovery=[];
 Object.assign(g,offset(wreck,-6));
 const n={id:wreck.id,kind:'car',model:wreck.model,road:r.id,dir:1,d:196,v:0};
 g.traffic=[n];
 assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>0,n));
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 E.accidentVehicles(g);
 const scene=g.accident.recovery;
 assert.ok(scene.plan);
 Object.assign(g,offset(scene.plan,7.1));
 run(g,scene,{accident:true,arrival:true});
}
// Longer rigid loads and the opposite carriageway require larger sweeps.
for(const [dir,bus,distance] of [[-1,true,13],[1,false,46],[-1,false,8.6]]){
 const {g,scene}=setup('loaded-'+distance,{dir,bus});
 scene.elapsed=17;scene.wreck.loaded=true;
 const blocker=offset(scene.plan,distance);
 const u=E.projection(r,blocker.x,blocker.y).u;
 g.traffic=[{id:'stopped',kind:'car',model:'125p',road:r.id,dir,d:dir===1?u:r.len-u,v:0}];
 run(g,scene);
}
// A temporary queue merits a normal stop. A lasting obstruction on
// the open road must still produce a safe pass after that initial wait.
{
 const {g,scene}=setup('on-road');
 scene.elapsed=25;scene.departed=30;scene.wreck.loaded=true;
 let prev=E.recoveryTruckPose(scene);
 Object.assign(g,offset(prev,25));
 for(let i=0;i<195;i++){
  g.worldT+=dt;E.recoveryTick(g,scene,dt);
  prev=verify(g,scene,prev);
  assert.ok(!scene.bypass);
 }
 const bumper=gap(prev,g)-4-E.playerLength(g)/2;
 assert.ok(bumper>2.4&&bumper<3);
 run(g,scene);
}
// A complete road closure must never trigger an unchecked shortcut.
// Removing the barrier leaves the player's car in place.
{
 const {g,scene}=setup('closed');
 scene.elapsed=17;scene.wreck.loaded=true;
 Object.assign(g,offset(scene.plan,11));
 const barrier={...offset(scene.plan,10),length:1,width:24,id:'closure'};
 E.registerStreetActors(null,null,null,null,()=>[barrier]);
 for(let i=0;i<65;i++){
  g.worldT+=dt;E.recoveryTick(g,scene,dt);
  assert.ok(!E.npcContact(E.recoveryActors(g).find(n=>n.kind==='tow'),barrier));
 }
 assert.ok(!scene.bypass&&scene.waiting);
 E.registerStreetActors(null);
 run(g,scene);
}
// The path is rechecked on every step. Insert a new obstacle after
// commitment, leave it in place long enough for a controlled retreat,
// then reopen the lane. The player does not have to move.
{
 const {g,scene}=setup('late');
 scene.elapsed=17;scene.wreck.loaded=true;
 Object.assign(g,offset(scene.plan,17));
 let prev=E.recoveryTruckPose(scene),blocked=false,retreated=false;
 for(let i=0;i<52;i++){
  g.worldT+=dt;E.recoveryTick(g,scene,dt);
  prev=verify(g,scene,prev);
 }
 assert.ok(scene.bypass&&scene.bypass.progress>2,'must commit to the planned bypass');
 const wall={...offset(scene.plan,16),length:.42,width:21,id:'new-obstacle'};
 E.registerStreetActors(null,null,null,null,()=>[wall]);
 for(let i=0;i<225;i++){
  const d=scene.bypass?.progress;
  g.worldT+=dt;E.recoveryTick(g,scene,dt);
  prev=verify(g,scene,prev);
  assert.ok(!E.npcContact({...prev,length:8,width:2.4},wall));
  if(scene.waiting)blocked=true;
  if(blocked&&scene.bypass&&scene.bypass.progress<d-.001)retreated=true;
  if(retreated&&!scene.bypass)break;
 }
 E.registerStreetActors(null);
 assert.ok(blocked&&retreated,'must stop and reassess a persistent obstruction');
 run(g,scene);
}
// A clear approach must retain its original in-line reverse.
{
 const {g,scene}=setup('clear');
 for(let i=0;i<80;i++){
  g.worldT+=dt;E.recoveryTick(g,scene,dt);
  const p=E.recoveryTruckPose(scene);
  assert.ok(!scene.bypass);
  assert.ok(Math.abs(E.projection(r,p.x,p.y).side-r.width*.25)<.01);
 }
}
console.log('PASS',frames,'tow physics frames,',restores,'mid-turn restores, player and NPC custody, blocked approach and loaded GPS rejoin');

