import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
await import('./test-driving-pedestrian-continuity.mjs');
await import('./test-driving-collision-continuity.mjs');
await import('./test-driving-spawn-traffic.mjs');
const require=createRequire(import.meta.url),{create}=require('../public/academy/driving-player.js');
const read=name=>readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
let assertions=0;
const check=(value,message)=>{assert.ok(value,message);assertions++;};
const eq=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);assertions++;};

// A narrow deterministic scene exercises whole-segment collisions, moving
// obstacles and malformed snapshots independently of the authored map.
const vehicles=[{cat:'B',width:1.8,length:4.5}],extras=[];
const clearance=(p,b)=>Math.max(Math.abs((p.x-b.x)*Math.cos(b.a)+(p.y-b.y)*Math.sin(b.a))-b.length/2,Math.abs(-(p.x-b.x)*Math.sin(b.a)+(p.y-b.y)*Math.cos(b.a))-b.width/2);
const fake={SIZE:1000,R:{vehicles},vehicle:i=>vehicles[i],landAt:(x,y)=>x>800?'water':'field',railCorridor:(x,y)=>y>800,pedestrianClearance:clearance,pedestrianSceneBodies:g=>[{x:g.x,y:g.y,a:g.a,width:1.8,length:4.5},...extras],practiceElevation:()=>0,propertySegmentClear:()=>true};
const P=create(fake,{playerId:'test-player'});
const fresh=()=>({index:0,x:100,y:100,a:0,v:0,t:33,worldT:77,mission:{id:2,phase:'drive',target:{x:430,y:500}},fuel:32,bank:800,earned:25,score:86,dist:1200,legalPoints:3,finesPLN:400,events:[{msg:'Saved event'}],trailerState:null});
const journey=g=>JSON.stringify(Object.fromEntries(Object.entries(g).filter(([k])=>!['playerAvatar','handbrake','braking','v'].includes(k))));
{
 const g=fresh(),before=journey(g);
 g.v=.1;eq(P.exit(g).code,'moving');check(!P.active(g));g.v=0;
 check(P.exit(g).ok);check(P.active(g));check(g.handbrake&&g.braking);eq(P.pose(g).id,'test-player');eq(journey(g),before);
 const original={x:g.x,y:g.y,a:g.a},start=P.pose(g);
 for(let i=0;i<100;i++)P.step(g,{gas:true},.05);
 const at=P.pose(g);check(Math.abs(Math.hypot(at.x-start.x,at.y-start.y)-7.5)<1e-8,'metres travelled at 1.5m/s');
 eq({x:g.x,y:g.y,a:g.a},original,'car remains parked');eq(journey(g),before,'walking changes no mission, journey or balance');
 eq(P.enter(g).code,'far','cannot enter a distant car');
 const saved=JSON.parse(JSON.stringify(P.serialize(g))),copy=fresh();
 check(P.restore(copy,saved).ok);eq(P.serialize(copy),saved,'walk position and car identity survive reload');eq(journey(copy),before);
 for(let i=0;i<100;i++)P.step(copy,{reverse:true},.05);
 check(P.enter(copy).ok);check(!P.active(copy));eq(journey(copy),before);check(!copy.handbrake&&!copy.braking);
}
{
 const g=fresh();check(P.exit(g).ok);const p=P.pose(g);
 extras.push({x:p.x+.65,y:p.y,a:0,length:.05,width:3});
 for(let i=0;i<50;i++)P.step(g,{gas:true},50);
 check(P.pose(g).x<=p.x+.65-.025-P.radius+.00001,'large dt cannot tunnel through thin wall');
 eq(P.pose(g).v,0,'blocked avatar stops walking');extras.length=0;
 const x=P.pose(g).x;P.step(g,{gas:true},100);check(P.pose(g).x-x<=.150001,'background time is bounded');
 const after=P.serialize(g);P.step(g,{gas:true},NaN);eq(P.serialize(g),after);P.step(g,{gas:true},-1);eq(P.serialize(g),after);
}
{
 const g=fresh();check(P.exit(g).ok);const initial=P.pose(g);
 P.step(g,{moveX:1,moveY:1},.1);check(Math.abs(Math.hypot(P.pose(g).x-initial.x,P.pose(g).y-initial.y)-.15)<1e-8,'diagonal is normalised');
 const before=P.pose(g);P.step(g,{gas:true,brake:true},.1);eq(P.pose(g).x,before.x);
 const a=P.pose(g).a;P.step(g,{right:true},.1);check(Math.abs(P.pose(g).a-a-.23)<1e-8,'turn without moving');
 const g2=fresh(),g3=fresh();P.exit(g2);P.exit(g3);for(let i=0;i<100;i++)P.step(g2,{gas:true},.05);for(let i=0;i<200;i++)P.step(g3,{gas:true},.025);check(Math.hypot(P.pose(g2).x-P.pose(g3).x,P.pose(g2).y-P.pose(g3).y)<1e-7,'movement independent of display rate');
 const edge=fresh();P.exit(edge);edge.playerAvatar.x=edge.x+P.walkRadius-.01;edge.playerAvatar.walkDistance=P.walkRadius;
 const beforeEdge=P.serialize(edge);check(!P.step(edge,{gas:true},.1));eq(P.serialize(edge),beforeEdge,'neighbourhood limit does not teleport avatar');check(P.notice(edge).includes(P.walkRadius+' m'),'explicit walk radius explanation');check(P.step(edge,{reverse:true},.1));eq(P.notice(edge),'','return towards car clears limit notice');
}
{
 const g=fresh();check(P.exit(g).ok);const saved=P.serialize(g);
 for(const patch of [{x:NaN},{y:Infinity},{a:'0'},{x:900},{x:-2},{walkDistance:-1},{walkDistance:Infinity},{walkDistance:1e12},{version:2},{outside:false},{parked:{...saved.parked,index:1}},{parked:{...saved.parked,x:101}},{parked:{...saved.parked,a:1}}]){
  const copy=fresh(),before=journey(copy),result=P.restore(copy,{...saved,...patch});check(!result.ok,'malformed snapshot accepted '+JSON.stringify(patch));check(!P.active(copy));eq(journey(copy),before,'invalid save changed journey');
 }
 const moved=fresh();P.exit(moved);moved.x+=.5;eq(P.enter(moved).code,'vehicle-moved');check(!P.step(moved,{gas:true},.1));
 eq(P.restore(fresh(),null).code,'inside');
}
{
 // All exits blocked by a solid building: no snapping through a wall.
 extras.push({x:100,y:100,a:0,length:30,width:30});const g=fresh();eq(P.exit(g).code,'blocked');check(!P.active(g));extras.length=0;
 // Fast traffic covers only the driver's door in the next 600ms.
 extras.push({x:95,y:98.6,a:0,length:4,width:1.2,v:8});const safe=fresh();check(P.exit(safe).ok);check(P.pose(safe).y>safe.y,'exit chooses passenger side away from approaching traffic');extras.length=0;
 for(const activity of [{done:true},{tow:true},{practiceExam:{}},{practicalExam:{}},{practicalExamActive:true},{fuelQuiz:{}},{roadQuiz:{}},{mission:{phase:'quiz'}}]){const locked={...fresh(),...activity};eq(P.exit(locked).code,'activity');}
 const g2=fresh();check(P.exit(g2).ok);const s=P.serialize(g2);extras.push({x:s.x,y:s.y,a:0,length:100,width:100});const back=fresh();eq(P.restore(back,s).code,'occupied-save');check(!P.active(back));extras.length=0;
}

{
 // A diagonal target can stay inside the walking circle while its
 // longer axis-only collision slide escapes it. Fall back to the legal axis.
 const axisOnly={...fake,propertySegmentClear:(a,b)=>a.x===b.x||a.y===b.y};
 const S=create(axisOnly),g=fresh();check(S.exit(g).ok);
 const r=S.walkRadius-.01;
 Object.assign(g.playerAvatar,{x:g.x+r*.5,y:g.y+r*Math.sqrt(.75),walkDistance:P.walkRadius});
 const p=S.pose(g);check(S.step(g,{moveX:.8,moveY:-.6},.1));
 eq(S.pose(g).x,p.x,'outside-circle x slide is rejected');
 check(S.pose(g).y<p.y,'legal y slide remains available');
 check(Math.hypot(S.pose(g).x-g.x,S.pose(g).y-g.y)<=S.walkRadius,'slide respects walking circle');
 check(S.restore(fresh(),S.serialize(g)).ok,'boundary slide remains reloadable');
}
{
 // A moving obstruction may occupy a saved position near the limit.
 // A recovery point beyond that limit must not strand the player there.
 const g=fresh();check(P.exit(g).ok);
 Object.assign(g.playerAvatar,{x:g.x+P.walkRadius-.01,y:g.y,walkDistance:P.walkRadius});
 const saved=P.serialize(g);
 const obstruction={x:saved.x,y:saved.y,a:0,length:.02,width:.02};
 const ground={...fake,pedestrianSceneBodies:()=>[obstruction],pedestrianGroundPose:raw=>({...raw,x:raw.x+.6})};
 const S=create(ground),copy=fresh(),before=journey(copy);
 eq(S.restore(copy,saved).code,'occupied-save','recovery may not cross walking radius');
 check(!S.active(copy));eq(journey(copy),before,'rejected recovery preserves car and journey');
 const inward=create({...ground,pedestrianGroundPose:raw=>({...raw,x:raw.x-.6})});
 check(inward.restore(fresh(),saved).ok,'nearby safe inward recovery remains available');
}

// Use the actual authored map and its shared building/vehicle collision
// index, not hand-written fixtures, for category, trailer and terrain checks.
const engineOptions={population:false},engineSource=read('driving-world-engine.js');
const engineExport='return {GAME_LICENCE_POINTS,';
assert.ok(engineSource.split(engineExport).length===2,'engine export anchor must match exactly once');
const testSource=engineSource.replace(engineExport,'return {localActors,turnSpeed,syncServices,avatarOccupies,GAME_LICENCE_POINTS,');
const E=new Function('options',testSource+';return worldEngine(options);')(engineOptions);
const actual=create(E);let exits=0,steps=0;
for(const cat of new Set(E.R.vehicles.map(v=>v.cat))){
 const index=E.R.vehicles.findIndex(v=>v.cat===cat),g=E.fresh(index);E.restoreTrailer(g,{});
 const before=journey(g),r=actual.exit(g);
 check(r.ok,'real world stationary exit failed for '+cat+': '+r.reason);exits++;
 const p=actual.pose(g),bodies=E.pedestrianSceneBodies(g,p.x,p.y,15);
 check(bodies.every(b=>E.pedestrianClearance(p,b)>=actual.radius-.00001),'real avatar intersects solid body '+cat);
 for(let i=0;i<12;i++){
  actual.step(g,{gas:true,right:i>7},.05);const at=actual.pose(g),solid=E.pedestrianSceneBodies(g,at.x,at.y,15);
  check(!['water','boundary','airport'].includes(E.landAt(at.x,at.y)));
  check(solid.every(b=>E.pedestrianClearance(at,b)>=actual.radius-.00001),'walk passed through building or car '+cat);steps++;
 }
 const s=JSON.parse(JSON.stringify(actual.serialize(g))),copy=E.fresh(index);E.restoreTrailer(copy,{});
 check(actual.restore(copy,s).ok,'real world reload failed '+cat);eq(actual.serialize(copy),s);eq(journey(g),before);
}
check(exits>=16,'all driving categories exercised');
// Lane-aware avatar avoidance is deliberately separate from normal crossing
// priority: the actual avatar does not freeze the whole road from a pavement.
const road=E.roads.find(r=>!r.oneway&&!r.urban&&!r.motorway&&!r.expressway&&!r.station&&r.len>700&&!r.feature.roundabout&&!r.feature.parking&&!r.feature.closed);
assert.ok(road,'long two-way regression road');
const avatar=(side,d=130)=>({id:'player-avatar',player:true,road:road.id,d,side,crossing:true,entering:true});
const centre=road.width*.25;
check(Number.isFinite(E.pedestrianYield(road,1,90,4.5,[avatar(centre)],1,1.85,centre).stop));
eq(E.pedestrianYield(road,1,90,4.5,[avatar(-centre)],1,1.85,centre).stop,Infinity,'opposite lane remains open');
eq(E.pedestrianYield(road,1,90,4.5,[avatar(road.width/2+1)],1,1.85,centre).stop,Infinity,'pavement cannot hold traffic');
check(Number.isFinite(E.pedestrianYield(road,1,90,4.5,[avatar(-centre)],1,1.85,-centre).stop),'overtaking vehicle sees avatar in its actual lane');
check(Number.isFinite(E.pedestrianYield(road,-1,road.len-170,4.5,[avatar(-centre)],1,2.55,centre).stop),'both directions share the physical avatar');
const trafficCase=(pedestrianD=130)=>{
 const g=E.fresh();Object.assign(g,E.lane(road,1,175,road.width/2+5),{a:road.a,worldT:0});
 const p=E.lane(road,1,pedestrianD);
 g.playerAvatar={version:1,outside:true,id:'player-avatar',...p,a:road.a,walkDistance:80,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};
 const n={id:'avatar-yield-car',kind:'car',road:road.id,dir:1,d:90,v:6,wait:0,lateral:centre};g.traffic=[n];
 return {g,n};
};
const live=trafficCase();
for(let i=0;i<480;i++)E.advanceWorld(live.g,.025);
check(live.n.d<130-E.actorLength(live.n)/2-2.9,'actual NPC stopped before walking player');
check(live.n.v<.05,'actual NPC reached a stop');
const atStop=live.n.d;
Object.assign(live.g.playerAvatar,E.lane(road,1,130,road.width/2+2));
for(let i=0;i<160;i++)E.advanceWorld(live.g,.025);
check(live.n.d>atStop+4,'NPC resumes after player reaches pavement');
// A close, fast approach must also cap this frame's travel at the available
// pedestrian stop distance, rather than relying only on gradual braking.
const close=trafficCase(100);close.n.d=94;close.n.v=15;
E.advanceWorld(close.g,.25);
check(close.n.d<=100-E.actorLength(close.n)/2-3+.00001,'idle tick cannot overrun avatar stop');
const setAvatar=(g,p)=>{g.playerAvatar={version:1,outside:true,id:'player-avatar',...p,a:p.a||0,walkDistance:110,parked:{index:g.index,x:g.x,y:g.y,a:g.a}};};
const npcBody=n=>({...E.npcPoint(n),a:E.npcHeading(n),length:E.actorLength(n),width:E.actorWidth(n)});
{
 const g=E.fresh();setAvatar(g,{x:g.x+5,y:g.y+5,a:0});const bodies=E.localActors(g).filter(b=>b.playerAvatar);eq(bodies.length,1);eq([bodies[0].length,bodies[0].width],[.68,.68]);eq(E.actorLength(bodies[0]),.68);eq(E.actorWidth(bodies[0]),.68);
 g.playerAvatar.parked.index=-1;eq(E.localActors(g).filter(b=>b.playerAvatar).length,0,'mismatched avatar is not a phantom obstacle');
}
let turnCases=0;
for(const sign of [-1,1]){
 const r=E.roads.find(r=>!r.oneway&&r.len>80&&r.B.edges.length>=4&&E.turnExit(r,1,sign));
 const n={id:'avatar-turn-'+sign,kind:'car',road:r.id,dir:1,v:3,wait:1};n.turn=E.turnConnector(r,1,E.turnExit(r,1,sign),n);check(!!n.turn);n.d=n.turn.start;
 const target=E.turnPoint(n.turn,Math.min(n.turn.length*.7,9)),g=E.fresh();Object.assign(g,{x:target.x+35,y:target.y+35,a:0,traffic:[n]});setAvatar(g,target);
 const avatarBody=E.localActors(g).find(b=>b.playerAvatar);let stopped=false;
 for(let i=0;i<240&&n.turn;i++){
  E.turnSpeed(n,E.localActors(g),.05);check(!E.npcContact(npcBody(n),avatarBody),'turning car crossed avatar');if(n.v<.01){stopped=true;break;}
 }
 check(stopped,'turning car stopped for avatar');const held=n.turn?.s;
 g.playerAvatar.y+=15;for(let i=0;i<80&&n.turn;i++)E.turnSpeed(n,E.localActors(g),.05);
 check(!n.turn||n.turn.s>held+.5,'turning car resumes after avatar clears');turnCases++;
}
let parkingCases=0;
{
 const shop=E.urbanSites.find(s=>s.kind==='market'),slot=E.parkedCars.find(p=>p.site===shop.id),g=E.fresh();Object.assign(g,{x:slot.x+35,y:slot.y+35,a:0,worldT:10});
 const n=E.beginParkingDeparture(g,slot);check(!!n,'actual departure route');g.traffic=[n];
 const path=n.parkingTrip.path,target=E.travelPose(path,Math.min(7,path.length*.6));setAvatar(g,target);
 const avatarBody=E.localActors(g).find(b=>b.playerAvatar);let stopped=false;
 for(let i=0;i<300&&n.parkingTrip;i++){
  E.parkingMove(g,n,.05);check(!E.npcContact(npcBody(n),avatarBody),'parking car crossed avatar');if(n.braking){stopped=true;break;}
 }
 check(stopped,'parking car yields');const held=n.parkingTrip.s;g.playerAvatar.x+=16;
 for(let i=0;i<100&&n.parkingTrip;i++)E.parkingMove(g,n,.05);
 check(!n.parkingTrip||n.parkingTrip.s>held+.5,'parking car resumes after avatar clears');parkingCases++;
}
let serviceCases=0;
{
 let n,t;
 for(let time=1;time<5000;time+=37){const candidate=E.truckAt(0,time),r=E.roads[candidate.road];if(candidate.v>3&&!candidate.turn&&r.len>500&&candidate.d>40&&r.len-candidate.d>200){n=candidate;t=time;break;}}
 check(!!n,'moving freight route fixture');const r=E.roads[n.road],p=E.npcPoint(n),g=E.fresh();Object.assign(g,{x:p.x+35,y:p.y+35,a:0,worldT:t});n.serviceClock=t;n.scheduleSpeed=n.v;g.traffic=[n];
 const target=E.lane(r,n.dir,n.d+E.actorLength(n)/2+12);target.a=E.npcHeading(n);setAvatar(g,target);const avatarBody=E.localActors(g).find(b=>b.playerAvatar);
 engineOptions.population=true;let stopped=false;
 for(let i=0;i<260;i++){
  g.worldT+=.05;g.serviceScan=g.worldT;E.syncServices(g,g.worldT,.05);check(!E.npcContact(npcBody(n),avatarBody),'freight service crossed avatar');if(n.braking&&n.v===0){stopped=true;break;}
 }
 check(stopped,'freight service yields');const held=n.serviceClock;g.playerAvatar.y+=16;
 for(let i=0;i<60;i++){g.worldT+=.05;g.serviceScan=g.worldT;E.syncServices(g,g.worldT,.05);}
 check(n.serviceClock>held+.3,'freight service resumes after avatar clears');engineOptions.population=false;serviceCases++;
}
console.log(JSON.stringify({status:'PASS',assertions,realCategories:exits,realWalkingSteps:steps,npcYieldCases:9,turnCases,parkingCases,serviceCases,scope:'movement and actual NPC simulation; UI/browser integration tested separately'}));
