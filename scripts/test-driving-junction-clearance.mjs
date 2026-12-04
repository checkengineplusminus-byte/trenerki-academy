import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false}),node=E.nodes[96],out=E.roads[14713],outDir=out.A===node?1:-1;
let cases=0;
for(const road of [396,4305])for(const model of ['tanker','star','jelcz','refuse','autosan','jelcz043','125p','polonez'])for(const distance of [1,3,5,7]){
 const r=E.roads[road],dir=r.B===node?1:-1,g=E.fresh(E.defaultVehicle);
 Object.assign(g,E.lane(out,outDir,distance),{a:E.direct(out,outDir).a,v:0,worldT:100,emergencyNext:1e12});
 const n={id:'clearance-test',model,kind:['autosan','jelcz043'].includes(model)?'bus':'car',road:r.id,dir,d:r.len-16,v:5,wait:1,served:true,nextRoad:E.straightExit(r,dir).r.id};
 for(let tick=0;tick<300;tick++){
  g.traffic=[n];E.advanceWorld(g,.05);
  assert.equal(E.playerContact(g,E.npcPoint(n),E.npcHeading(n),E.actorLength(n),E.actorWidth(n)),false,`${model} crosses departing student's body: road ${road}, clearance ${distance}`);
 }
 assert.equal(n.v,0,'cross traffic waits for the rear of the student to clear');
 const far=E.followingContinuation(out,outDir);
 Object.assign(g,E.lane(far?.r||out,far?.dir||outDir,60),{a:far?.a||E.direct(out,outDir).a});
 for(let tick=0;tick<500&&n.road===r.id;tick++){g.traffic=[n];E.advanceWorld(g,.05);}
 assert.notEqual(n.road,r.id,'traffic resumes once the junction is clear');cases++;
}
console.log('PASS Lipowa physical junction clearance: '+cases+' vehicle approaches, stopped clearances and resumptions');

// The east arm of the Zielone Wzgórza roundabout, at the queue recorded at 623 m.
const dolinna=E.roads[112];
for(const model of ['jelcz','warszawa','polonez']){
 const g=E.fresh();
 Object.assign(g,{x:39312.84074844132,y:50002.212245554445,a:.8549921747444786,v:0,worldT:100,emergencyNext:1e12});
 const n={id:'east-arm-test',kind:'car',model,road:dolinna.id,dir:-1,d:dolinna.len-22,v:4.5,lateral:dolinna.width*.25};
 for(let tick=0;tick<280;tick++){
  g.traffic=[n];E.advanceWorld(g,.025,false);
  assert.equal(E.playerContact(g,E.npcPoint(n),E.npcHeading(n),E.actorLength(n),E.actorWidth(n)),false,model+' clips the parked car while rotating');
 }
 assert.equal(n.v,0,model+' stops before its rear corner reaches the driver');
 Object.assign(g,E.lane(dolinna,1,40),{a:dolinna.a});
 for(let tick=0;tick<480&&n.road===dolinna.id;tick++){g.traffic=[n];E.advanceWorld(g,.025,false);}
 assert.ok(E.roads[n.road].feature.roundabout,model+' enters the roundabout after the stopped car clears');
}
console.log('PASS Zielone Wzgórza, three recorded models stop and resume at the east arm');

// Recreate the closing speed at a seam on the southern approach from Jasny Brzeg.
const regional=E.roads[337],continuation=E.followingContinuation(regional,1);
for(const corridor of [true,false]){
 const g=E.fresh(),offset=corridor?0:regional.width*.25;
 Object.assign(g,E.lane(continuation.r,continuation.dir,corridor?10:85),{a:continuation.a,v:0,worldT:100,emergencyNext:1e12});
 const n={id:'rescue-seam-test',kind:'emergency',road:regional.id,dir:1,d:regional.len-.15,v:23,lateral:offset,wait:0};
 let crossed=false;
 for(let tick=0;tick<550;tick++){
  g.traffic=[n];E.advanceWorld(g,.025,false);
  if(!crossed&&n.road!==regional.id){
   assert.ok(Math.abs(n.lateral-offset)<.1,'no lane jump at road seam');crossed=true;
  }
  assert.ok(!E.playerContact(g,E.npcPoint(n),E.npcHeading(n),E.actorLength(n),E.actorWidth(n)),'emergency vehicle clears the stopped car');
 }
 assert.ok(crossed);
}
console.log('PASS Jasny Brzeg emergency approach, corridor and ordinary lane');

// Recorded standstill on Droga Wzgórz. The bicycle is 2.14 m behind the car centre.
const hillsRoad=E.roads[154];
for(const obstruction of ['beside','in front','angled']){
 const g=E.fresh(),rider={id:'kalinow-rider',kind:'cycle',road:hillsRoad.id,dir:1,d:1228.34421,v:0,lateral:4.65};
 const adjacent=obstruction!=='in front',ahead=adjacent?2.13537:5,side=adjacent?2.68169:rider.lateral;
 Object.assign(g,E.lane(hillsRoad,1,rider.d+ahead,side),{a:hillsRoad.a+(obstruction==='angled'?.5:adjacent?.10729:0),worldT:100,emergencyNext:1e9,v:0});
 const start=rider.d;
 for(let tick=0;tick<400;tick++){
  g.traffic=[rider];E.advanceWorld(g,.025,false);
  assert.ok(!E.playerContact(g,E.npcPoint(rider),E.npcHeading(rider),E.actorLength(rider),E.actorWidth(rider)));
 }
 if(obstruction==='beside')assert.ok(rider.d-start>12,'cyclist clears a parallel car');
 else assert.equal(rider.d,start,'cyclist waits at an obstructed passage');
}
console.log('PASS Kalinów cyclist clears a stopped parallel car and waits behind an obstruction');

// Kwiatowa, Borki: the player's stopped car occupies the pull from the nose
// of a rigid Jelcz. A straight pickup from the other end remains clear.
{
 const g=E.fresh();
 Object.assign(g,{x:87403.381875,y:75597.3,a:Math.PI,v:0,worldT:100,traffic:[],npcRecovery:[]});
 const wreck={id:'borki-jelcz',kind:'car',model:'jelcz',road:2160,dir:-1,
  x:87401.931737,y:75601.824019,a:-1.567588,length:7.55,width:2.5};
 const scene=E.createRecovery(g,wreck);
 g.npcRecovery.push(scene);
 assert.ok(scene.plan?.flip,'clear rear pickup for a rigid vehicle');
 for(let i=0;i<800;i++){
  g.worldT+=.05;E.recoveryTick(g,scene,.05);
  const truck=E.recoveryTruckPose(scene);
  assert.ok(!E.playerContact(g,truck,truck.a,8,2.4),'recovery truck clears stopped player');
 }
 assert.ok(scene.wreck.loaded&&scene.departed>30,'Jelcz leaves the intersection on the tow truck');
 console.log('PASS Borki, rigid Jelcz lifted at the accessible end of the wreck');
}

// Same loaded truck and westbound road as the rear contact at 9.639 km.
{
 const g=E.fresh();
 Object.assign(g,{v:0,worldT:100,traffic:[],npcRecovery:[]});
 const wreck={id:'borki-follow',kind:'car',model:'jelcz',road:8215,dir:1,x:86866.5812,y:75602.7,a:0,length:7.55,width:2.5};
 const scene=E.createRecovery(g,wreck);
 scene.plan={road:8215,dir:-1,center:315.293717,offset:-2.7,x:86854.706203,y:75602.7,a:Math.PI,reverse:14,flip:true};
 scene.elapsed=60;scene.departed=8851.6339;scene.wreck.loaded=true;g.npcRecovery.push(scene);
 const start=E.recoveryTruckPose(scene);
 Object.assign(g,E.orientedPoint(start.x,start.y,start.a,26,.2),{a:start.a});
 for(let i=0;i<400;i++)E.recoveryTick(g,scene,.025);
 const stopped=E.recoveryTruckPose(scene),bumperGap=Math.hypot(g.x-stopped.x,g.y-stopped.y)-4-E.playerLength(g)/2;
 assert.ok(bumperGap>=2.4&&bumperGap<3.0,'loaded recovery vehicle preserves a stopped bumper gap');
 const before=scene.departed;
 Object.assign(g,E.orientedPoint(stopped.x,stopped.y,stopped.a,120,0));
 for(let i=0;i<80;i++)E.recoveryTick(g,scene,.025);
 assert.ok(scene.departed-before>10,'truck can follow again after lane clears');
 const actors=E.recoveryActors(g),load=actors.find(o=>o.id===wreck.id),truck=actors.find(o=>o.kind==='tow');
 assert.ok(load.v>0&&load.v===truck.v,'a backwards-loaded wreck travels with the truck');
 assert.ok(Math.cos(load.a-truck.a)>.999,'traffic sees the direction of travel');
 console.log('PASS Borki, loaded recovery truck stops behind driver and resumes');
}

// Recorded standstill beside a slightly angled car on Droga Wzgórz.
for(const blocked of [false,true]){
 const g=E.fresh(),road=E.roads[8167],dir=-1;
 const rider={id:'edge-rider',kind:'cycle',road:road.id,dir,d:647.5947193,v:0,lateral:4.65};
 Object.assign(g,{x:69831.0380621,y:78982.4718214,a:2.492563698,worldT:100,emergencyNext:1e9,v:0});
 if(blocked)Object.assign(g,E.lane(road,dir,rider.d+5,rider.lateral),{a:E.direct(road,dir).a});
 const start=rider.d;
 for(let i=0;i<400;i++){
  g.traffic=[rider];E.advanceWorld(g,.025,false);
  assert.ok(rider.lateral+E.actorWidth(rider)/2<road.width/2);
  assert.ok(!E.playerContact(g,E.npcPoint(rider),E.npcHeading(rider),E.actorLength(rider),E.actorWidth(rider)));
 }
 if(blocked)assert.equal(rider.d,start);else assert.ok(rider.d-start>12);
}
console.log('PASS stopped angled car, cycle clears on asphalt or waits when blocked');

// The Sosnowe Pole queue held next to a disabled emergency vehicle on a flatbed.
{
 const road=E.roads[7560],dir=-1,lead={id:'queue-leader',kind:'car',model:'jelcz',road:road.id,dir,d:212,lateral:3.97,v:0};
 const p=E.npcPoint(lead),emergency={...E.lane(road,dir,190),id:'rescue',road:road.id,dir,kind:'emergency',v:0};
 assert.equal(E.rescueYield(road,lead,p,[emergency]).target,0,'yield to an active emergency vehicle');
 assert.equal(E.rescueYield(road,lead,p,[{...emergency,crashed:true}]),null,'a recovered emergency vehicle is cargo');
 assert.equal(E.rescueYield(road,lead,p,[{...emergency,n:{crashed:true}}]),null,'a disabled emergency vehicle awaits recovery');
}
console.log('PASS Sosnowe Pole, disabled emergency vehicle releases the queue');

// A side street ends beside the flatbed at the east entrance to Wierzbica's ring.
{
 const g=E.fresh(),road=E.roads[3201];
 Object.assign(g,{x:65819.7703,y:18697.2891,a:Math.PI,worldT:100,emergencyNext:1e9,traffic:[],npcRecovery:[]});
 const wreck={id:'ring-wreck',kind:'pirate',model:'125p',road:20606,dir:1,x:65802.2070,y:18679.5554,a:-1.6514278,length:4.23,width:1.63,frontExtent:2.115};
 const scene=E.createRecovery(g,wreck);
 scene.plan={road:20606,dir:1,center:4.70804,offset:6.24345,x:65801.384287,y:18669.373636,a:wreck.a,reverse:14,flip:false};
 Object.assign(scene,{elapsed:6,crew:35.403,lastAt:g.worldT});g.npcRecovery.push(scene);
 const car={id:'side-street',kind:'car',model:'polonez',road:road.id,dir:1,d:465,v:6,lateral:3,wait:0};
 let stopped=false;
 for(let i=0;i<500;i++){
  g.traffic=[car];E.advanceWorld(g,.05,false);
  if(scene.elapsed>=17)continue;
  const p={...E.npcPoint(car),a:E.npcHeading(car),length:E.actorLength(car),width:E.actorWidth(car)};
  assert.ok(!E.npcContact(p,{...E.recoveryTruckPose(scene),length:8,width:2.4}),'cross traffic must clear the ramp');
  stopped||=car.v<.2;
 }
 assert.ok(stopped&&scene.departed>0,'loading completes while cross traffic waits');
}
console.log('PASS Wierzbica, crossing traffic waits outside the loading area');
