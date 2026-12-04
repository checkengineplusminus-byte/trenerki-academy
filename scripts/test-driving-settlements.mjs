import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),E=require('../public/academy/driving-world-engine.js')(),B=E.defaultVehicle;
const report={roads:0,directions:0,surveySamples:0,physicsSteps:0,newFrontages:E.frontages.length,residentAnimals:0,questions:0,adversarial:0};
// Survey every allowed carriageway in both directions at <=25m intervals;
// exercise the actual player physics at three positions on every segment.
// This is automated sampling, not a claimed full human drive or phone test.
// Junctions have a single shared node. A geometric crossing with no node
// would look driveable but make the GPS route or traffic pass straight through.
const bins=new Map(),regionalNames=new Set();
for(const r of E.roads){
 if(r.feature.regional==="county"||r.feature.regional==="lane")regionalNames.add(r.name);
 const keys=[];
 for(let x=Math.floor(Math.min(r.A.x,r.B.x)/500);x<=Math.floor(Math.max(r.A.x,r.B.x)/500);x++){
  for(let y=Math.floor(Math.min(r.A.y,r.B.y)/500);y<=Math.floor(Math.max(r.A.y,r.B.y)/500);y++)keys.push(x+":"+y);
 }
 for(const b of new Set(keys.flatMap(k=>bins.get(k)||[]))){
  if(r.A===b.A||r.A===b.B||r.B===b.A||r.B===b.B)continue;
  const cross=r.dx*b.dy-r.dy*b.dx;if(Math.abs(cross)<1e-6)continue;
  const dx=b.A.x-r.A.x,dy=b.A.y-r.A.y,u=(dx*b.dy-dy*b.dx)/cross,v=(dx*r.dy-dy*r.dx)/cross;
  assert.ok(u<=.01||u>=r.len-.01||v<=.01||v>=b.len-.01,`unconnected crossing: ${r.name} / ${b.name}`);
 }
 for(const k of keys){if(!bins.has(k))bins.set(k,[]);bins.get(k).push(r);}
 for(const u of [.1,.3,.5,.7,.9]){const p=E.lane(r,1,r.len*u,0);assert.ok(!E.lakes.some(l=>((p.x-l.x)/l.rx)**2+((p.y-l.y)/l.ry)**2<1),"road through lake: "+r.name);}
}
assert.equal(regionalNames.size,35);
assert.equal(E.hamlets.length,12);
assert.ok(new Set(E.towns.map(t=>t.y)).size>=9,"towns must occupy different latitudes");
const savedTown=E.towns[1],savedGame={x:38002.7,y:22450,a:-Math.PI/2,fuel:24,dist:15200,bank:275};
const restoredGame=E.migrateRoadGeometry(savedGame,3);
const oldPosition={x:savedTown.x+2.7,y:savedTown.y+450};
const oldApproach=[...E.bypassGeometry.values()].find(r=>r.name.startsWith('Droga Regionalna ')&&E.projection(r,oldPosition.x,oldPosition.y).dist<3);
const projected=E.projection(oldApproach,oldPosition.x,oldPosition.y),currentRoad=E.roads[oldApproach.id];
const expected=E.lane(currentRoad,1,projected.u/oldApproach.len*currentRoad.len,projected.side);
assert.ok(Math.hypot(restoredGame.x-expected.x,restoredGame.y-expected.y)<.01);
assert.ok(E.locate(restoredGame.x,restoredGame.y,restoredGame.a));
assert.deepEqual([restoredGame.fuel,restoredGame.dist,restoredGame.bank],[24,15200,275]);
const start=E.locate(E.fresh(B).x,E.fresh(B).y,E.fresh(B).a),reached=new Set([start.r.A.id]),queue=[start.r.A];
for(let i=0;i<queue.length;i++)for(const r of queue[i].edges){const dir=r.A===queue[i]?1:-1;if(!E.gpsAllowed(r,dir,B))continue;const n=E.direct(r,dir).to;if(!reached.has(n.id)){reached.add(n.id);queue.push(n);}}
for(const r of E.roads){
 let checked=false;
 for(const dir of r.oneway?[1]:[1,-1]){
  if(!E.gpsAllowed(r,dir,B))continue;checked=true;report.directions++;
  assert.ok(reached.has(E.direct(r,dir).from.id),`unreachable road ${r.id} ${dir}`);
  const count=Math.max(2,Math.ceil(r.len/25));
  for(let i=1;i<count;i++){
   const d=r.len*i/count,p=E.ringPose(r,d)||E.lane(r,dir,d),a=E.ringPose(r,d)?.a??E.direct(r,dir).a;
   assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));assert.ok(E.locate(p.x,p.y,a),`gap ${r.id} ${dir} ${d}`);report.surveySamples++;
  }
  if(r.len<8||r.feature.roundabout)continue;
  for(const f of [.25,.5,.75]){
   const g=E.fresh(B),p=E.lane(r,dir,r.len*f);Object.assign(g,p,{a:E.direct(r,dir).a,v:2,turnHelp:false});
   // Suppress course interactions, keeping the actual motion/road physics.
   g.practiceExamInside=true;
   for(let i=0;i<4;i++){E.step(g,{gas:true},.025,false);assert.ok(!g.done&&!g.off,`physics road ${r.id} ${dir}`);report.physicsSteps++;}
  }
 }
 if(checked)report.roads++;
}
// Preserve saved chainage when a new access road splits an old segment.
for(const {old,pieces} of E.settlementSplits.values())for(const fraction of [.1,.5,.9]){
 const u=old.len*fraction,p=E.lane(old,1,u),saved={...p,a:old.a,dist:12345,fuel:37,earned:50,gameLost:20,mission:{id:1,target:{road:old.id,u}}};
 const m=E.migrateRoadGeometry(saved,2),r=E.roads[m.mission.target.road],q=E.lane(r,1,m.mission.target.u,0),expected=E.migrateRoadGeometry({...E.lane(old,1,u,0),a:old.a},2);
 assert.ok(Math.hypot(q.x-expected.x,q.y-expected.y)<.01);assert.equal(m.dist,12345);assert.equal(m.fuel,37);assert.equal(m.earned,50);
}
assert.equal(E.pedestrianStreets.length,24);
for(const r of E.pedestrianStreets){
 assert.ok(!E.gpsAllowed(r,1,B)&&!E.gpsAllowed(r,-1,B));
 const g=E.fresh(B);Object.assign(g,E.lane(r,1,r.len*.5),{a:r.a,dist:789,fuel:31,bank:52});
 const m=E.migrateRoadGeometry(g,2),loc=E.locate(m.x,m.y,m.a);assert.ok(loc&&!loc.r.feature.closed);assert.equal(m.bank,52);assert.equal(m.dist,789);assert.equal(m.fuel,31);
 assert.ok(!E.busRoutes.some(b=>b.legs.some(l=>l.road===r.id)));
}
let continuousBends=0;
for(const r of E.roads.filter(r=>r.feature.settlement))for(const dir of [1,-1]){
 const q=E.direct(r,dir),other=q.to.edges.find(s=>s!==r);if(q.to.type||q.to.edges.length!==2||other?.chain?.key!==r.chain.key)continue;
 assert.equal(E.bendContinuation(q)?.r,other);continuousBends++;
}
assert.ok(continuousBends>1000);
assert.equal(E.districts.length,36);assert.equal(E.districts.filter(d=>d.housing).length,12);assert.equal(new Set(E.settlementLayouts.map(p=>JSON.stringify(p))).size,12);
assert.ok(E.frontages.length>1000);
for(const b of E.frontages.flatMap(s=>s.buildings))for(const [x,y] of [[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]]){
 assert.ok(!E.roadsNear(x,y,15).some(r=>E.projection(r,x,y).dist<r.width/2+2),'new house overlaps road');
}
// Dense forest placement must be deterministic and respect rejected positions.
for(let i=0;i<100;i++){
 const a=E.forestPlants(5000+i*25,14000),b=E.forestPlants(5000+i*25,14000);
 assert.deepEqual(a,b);assert.ok(a.length>=4&&a.length<=16);
 assert.ok(E.forestPlants(5000+i*25,14000,(x,y)=>x%25>12).every(p=>p[0]%25>12));
}
const animals=E.faunaNear(E.SIZE/2,E.SIZE/2,E.SIZE,0);report.residentAnimals=animals.length;
const a0=new Map(E.faunaNear(E.SIZE/2,E.SIZE/2,E.SIZE,22.99).map(a=>[a.id,a]));for(const a of E.faunaNear(E.SIZE/2,E.SIZE/2,E.SIZE,23.01)){const b=a0.get(a.id);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.07,'no jump after grazing or running');}
assert.ok(animals.length>150&&animals.some(a=>a.species==='cow')&&animals.some(a=>a.species==='sheep'));
for(const t of [0,5,12,19,23,41,77,129,499])for(const a of E.faunaNear(E.SIZE/2,E.SIZE/2,E.SIZE,t)){
 assert.ok(!['water','boundary'].includes(E.landAt(a.x,a.y)));
 assert.ok(!E.roadsNear(a.x,a.y,20).some(r=>E.projection(r,a.x,a.y).dist<r.width/2+2),'resident wanders onto a road');
}
assert.equal(E.hazards.filter(h=>h.type==='pet').length,12);
// Every question, answer permutation and award; all practice histories survive.
for(const [kind,bank] of [['start',E.roadQuizBank],['practice',E.practiceExamBank]]){
 assert.equal(new Set(bank.map(q=>q[0])).size,bank.length);
 for(const [id,row] of bank.entries()){
  assert.equal(row.length,6);assert.equal(new Set(row.slice(1,4)).size,3);assert.ok(row.every(v=>typeof v==='string'&&v.trim()));assert.ok(row[5].length>35,'Each question must explain the correct answer');
  for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]])for(let choice=0;choice<3;choice++){
   const g=E.fresh(B);if(kind==='practice')g.practiceExam={ids:[id,id,id,id,id],orders:[order,order,order,order,order],index:0,correct:0};else g.roadQuiz={id,kind,order};
   const q=E.roadQuizQuestion(g),correct=order.indexOf(0);assert.equal(q.correct,correct);assert.equal(q.options[correct],row[1]);assert.ok(q.explanation.includes(row[5]));
   const result=E.answerRoadQuiz(g,choice);assert.equal(result.ok,choice===correct);assert.equal(g.bank,choice===correct?5:-1);report.questions++;
  }
 }
}
// Deliberate turn assistance: input matrix and physical drive through both turns.
const r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&E.direct(r,1).to.edges.filter(r=>!r.oneway).length>=4);
assert.ok(r);
const make=()=>{const g=E.fresh(B);Object.assign(g,E.lane(r,1,r.len-5),{a:r.a,v:3,signal:1,signalAt:0});return g;};
for(const speed of [0,3,9,-2])for(const input of [{gas:true,right:true},{gas:true,left:true},{gas:true,right:true,brake:true},{gas:true,right:true,reverse:true}])for(const enabled of [true,false])for(const grip of [1,.6]){
 const g=make();Object.assign(g,{v:speed,turnHelp:enabled,weather:{grip}});const {x,y}=g;
 const engaged=E.assistJunctionTurn(g,input,E.locate(g.x,g.y,g.a),.025,g.a);
 assert.equal(g.x,x);assert.equal(g.y,y);
 assert.equal(engaged,speed>0&&enabled&&!input.left&&!input.brake&&!input.reverse);
 report.adversarial++;
}
assert.equal(report.adversarial,64);
for(const sign of [-1,1]){
 const g=make(),out=E.turnExit(r,1,sign);assert.ok(out);g.signal=sign;
 let engaged=false;
 for(let i=0;i<260;i++){
  // Maintain a slow physical test speed; no positional snaps onto the curve.
  g.v=3;g.signal=sign;g.signalAt=g.t;
  E.step(g,{gas:true,[sign===1?'right':'left']:true},.025,false);engaged ||= !!g.turnAssist;
  const loc=E.locate(g.x,g.y,g.a);
  if(loc?.r===out.r&&Math.abs(E.ang(g.a-out.a))<.25){assert.ok(!g.off);break;}
 }
 const loc=E.locate(g.x,g.y,g.a);assert.ok(engaged&&loc?.r===out.r&&Math.abs(E.ang(g.a-out.a))<.3,`turn ${sign} failed`);
}
console.log('PASS settlements, every-road survey, sampled driving, all question permutations, explanations and turn assistance:',JSON.stringify(report));

// Sample ordinary intersections across the actual atlas, including narrow,
// angled and offset roads, one-way exits, short taps and continuously held keys.
{
 const arms=[];
 for(const r of E.roads){
  if(r.len<55||r.feature.parking||r.station||r.ramp||r.motorway||r.expressway||r.feature.closed||r.feature.roundabout)continue;
  for(const dir of r.oneway?[1]:[1,-1]){
   const q=E.direct(r,dir);
   if(q.to.edges.length<3||q.to.type==='roundabout'||E.rule(r,dir)==='light')continue;
   for(const sign of [-1,1]){
    const out=E.turnExit(r,dir,sign);
    if(out&&out.r.len>45&&!out.r.feature.roundabout&&Math.abs(E.ang(out.a-q.a))<2.6&&E.gpsAllowed(out.r,out.dir,B)&&E.playerTurnChoices(q,sign,B).length===1&&E.playerTurnChoices(q,sign,B)[0].out.r===out.r)arms.push({r,q,dir,sign,out});
   }
  }
 }
 const towns=new Set(),fleet=[B,B,'C+E','D','A2'].map(c=>typeof c==='number'?c:E.R.vehicles.findIndex(v=>v.cat===c));
 for(let i=0;i<160;i++){
  const {r,q,dir,sign,out}=arms[(i*5791+123)%arms.length],lead=[4,11,17,23][i%4],v=[4.5,7,10,13.8][Math.floor(i/2)%4];
  let index=fleet[i%fleet.length];
  if(!E.gpsAllowed(r,dir,index)||!E.gpsAllowed(out.r,out.dir,index))index=B;
  const g=E.fresh(index),offset=r.width*.25+(i%3-1)*.44;
  Object.assign(g,E.lane(r,dir,r.len-lead,offset),{a:q.a+(i%3-1)*.085,v,weather:{grip:i%3===0?.68:1},worldT:100});
  if(i%3>0||lead>15)E.signal(g,sign);
  let engaged=false,finished=false;
  for(let tick=0;tick<400;tick++){
   const before={x:g.x,y:g.y,v:g.v};
   E.step(g,{gas:true,[sign===1?'right':'left']:tick<(i%3===1?400:4)},.025,false);
   engaged||=!!g.turnAssist;
   assert.ok(Math.hypot(g.x-before.x,g.y-before.y)<=Math.max(before.v+2.1*.025,g.v)*.025+.0001,'unexpected position correction');
   assert.ok(!g.off&&!g.done,'left the road at '+r.name+' / '+out.r.name);
   const p=E.projection(out.r,g.x,g.y),along=out.dir===1?p.t:out.r.len-p.t,side=p.side*out.dir;
   if(along>Math.max(8,r.width/2+2)&&Math.abs(E.ang(g.a-out.a))<.7&&!out.r.ramp)assert.ok(side>=-.3,'drifted across exit centreline');
   if(along>=30&&Math.abs(E.ang(g.a-out.a))<.18){
    assert.ok(Math.abs(side-(out.r.ramp?0:out.r.width*.25))<1.2,'missed outbound lane');finished=true;break;
   }
  }
  assert.ok(engaged&&finished,'failed assisted turn on road '+r.id+' into '+out.r.id);
  const nearest=E.towns.reduce((a,b)=>Math.hypot(a.x-q.to.x,a.y-q.to.y)<Math.hypot(b.x-q.to.x,b.y-q.to.y)?a:b);towns.add(nearest.id);
 }
 assert.ok(towns.size>=10);
 const manual=make();E.step(manual,{gas:true,right:true},.025,false);assert.ok(manual.turnAssist);
 E.step(manual,{gas:true,left:true},.025,false);assert.equal(manual.turnAssist,null);
 for(const cancel of ['brake','reverse','handbrake']){
  const g=make();E.step(g,{gas:true,right:true},.025,false);E.step(g,{[cancel]:true},.025,false);assert.equal(g.turnAssist,null);
 }
 const redRoad=E.roads.find(r=>r.urban&&r.len>50&&E.rule(r,1)==='light'&&E.turnExit(r,1,1));
 const red=E.fresh(B);Object.assign(red,E.lane(redRoad,1,redRoad.len-8),{a:redRoad.a,v:6,signal:1});
 while(E.light(redRoad.B,red.worldT,redRoad)!=='red')red.worldT++;
 assert.equal(E.assistJunctionTurn(red,{right:true},E.locate(red.x,red.y,red.a),.025),false);
 console.log('PASS 160 physical turns across '+towns.size+' town areas, right-hand exits, late taps, held steering, wet grip and manual takeover');
}

// Replay each unsignalized exit against approaching and departing public traffic.
{
 let exits=0,conflicts=0;
 for(const r of E.roads){
  if(!(r.station||r.feature.parking&&!r.feature.turnaround))continue;
  for(const dir of r.oneway?[1]:[1,-1]){
   if(!E.gpsAllowed(r,dir,B))continue;
   const q=E.direct(r,dir),n=q.to;if(!n.propertyExit||n.type==='light')continue;
   const approaches=n.edges.filter(o=>!o.station&&!o.feature.parking&&!o.feature.closed)
    .map(o=>E.direct(o,o.B===n?1:-1)).filter(a=>E.gpsAllowed(a.r,a.dir,B));
   if(!approaches.length)continue;
   exits++;
   assert.equal(E.junctionReason(r,dir,r.len-5,3,[],'player',null),null);
   for(const a of approaches){
    const car={id:'through',road:a.r.id,dir:a.dir,v:6,length:4.5,width:1.85,
     ...E.lane(a.r,a.dir,Math.max(0,a.r.len-10))};
    assert.equal(E.junctionReason(r,dir,r.len-5,3,[car],'player',null),'entry',r.name+' / '+a.r.name);
    conflicts++;
   }
  }
 }
 assert.ok(exits>250&&conflicts>500);
 console.log('PASS',exits,'property and fuel-station exits;',conflicts,'cross-traffic approaches');
}
// Use the player controls on every roundabout arm, in both the entry and exit direction.
{
 let entries=0,exits=0;
 for(const arc of E.roads.filter(r=>r.ring)){
  const node=arc.B,arm=node.edges.find(r=>!r.ring);if(!arm)continue;
  const nextArc=node.edges.find(r=>r.ring&&r.A===node),ring=arc.ring.q;
  for(const entering of [true,false]){
   const r=entering?arm:arc,dir=r.B===node?1:-1,out=entering?nextArc:arm,outDir=out.A===node?1:-1;
   if(!E.gpsAllowed(r,dir,B)||!E.gpsAllowed(out,outDir,B))continue;
   const g=E.fresh(B),d=entering?r.len-10:r.len*.15;
   Object.assign(g,entering?{...E.lane(r,dir,d),a:E.direct(r,dir).a}:E.ringPose(r,d),{v:3});
   if(!entering)E.signal(g,1);
   let finished=false;
   for(let tick=0;tick<240&&!finished;tick++){
    E.step(g,{gas:true,right:tick<4,routeExit:out.id},.025,false);
    const loc=E.locate(g.x,g.y,g.a);
    assert.ok(!g.off&&!g.done&&!g.events.some(e=>e.msg.includes('kierunkowskazu')));
    finished=entering?loc?.r.ring?.q===ring&&g.dist>16&&Math.abs(Math.hypot(g.x-ring.x,g.y-ring.y)-ring.r)<2:
     loc&&loc.dir===outDir&&(loc.r===out||loc.r.chain?.key===out.chain?.key&&!loc.r.feature.roundabout)&&g.dist>19&&Math.abs(E.ang(g.a-E.direct(loc.r,loc.dir).a))<.24;
   }
   assert.ok(finished,arm.name+' / '+ring.name);if(entering)entries++;else exits++;
  }
 }
 console.log('PASS physical roundabout approaches:',entries,'entries and',exits,'exits');
}
// Signposted slip-road exits and lane changes onto the main carriageway use
// different conflict rules. An occupied passing lane does not block a free merge.
{
 let merges=0,exits=0;
 for(const r of E.roads.filter(r=>r.ramp))for(const dir of r.oneway?[1]:[1,-1]){
  const q=E.direct(r,dir),node=q.to,fast=node.edges.some(o=>o.motorway||o.expressway);
  const arms=node.edges.filter(o=>!o.ramp&&!o.feature.closed&&!o.feature.parking&&!o.station);
  if(!arms.length)continue;
  const incoming=arms.map(o=>E.direct(o,o.B===node?1:-1)).filter(a=>E.gpsAllowed(a.r,a.dir,B));
  if(!incoming.length)continue;
  assert.equal(E.junctionReason(r,dir,r.len-5,6,[],'player',null),null);
  for(const a of incoming){
   const d=Math.max(0,a.r.len-12),car={id:'main',road:a.r.id,dir:a.dir,v:12,width:1.85,length:4.5,...E.lane(a.r,a.dir,d)};
   assert.equal(E.junctionReason(r,dir,r.len-5,6,[car],'player',null),fast?'merge':'rampYield');
   if(fast){
    Object.assign(car,E.lane(a.r,a.dir,d,-a.r.width*.25));
    assert.equal(E.junctionReason(r,dir,r.len-5,6,[car],'player',null),null);
   }
  }
  if(fast)merges++;else{
   assert.ok(E.signs.some(s=>s.code==='A-7'&&s.dir===dir&&(s.r===r||s.junctionAhead>0&&s.value===node.id&&s.r.name===r.name)));
   exits++;
  }
 }
 assert.ok(merges>0&&exits>0);
 console.log('PASS',merges,'main-carriageway merges and',exits,'signed ramp exits');
}
// Optional longer test: actually integrate every non-roundabout segment from
// end to end, in every allowed direction. Junction/ring transitions are covered
// by the separate regression. Traffic is disabled to isolate road continuity.
if(process.argv.includes('--full-drive')){
 let segments=0,steps=0,metres=0;const failures=[];
 for(const r of E.roads){
  if(r.feature.roundabout)continue;
  for(const dir of r.oneway?[1]:[1,-1]){
   if(!E.gpsAllowed(r,dir,B))continue;
   const margin=Math.min(2,r.len*.2),distance=r.len-margin*2,g=E.fresh(B);
   Object.assign(g,E.lane(r,dir,margin),{a:E.direct(r,dir).a,v:Math.min(10,(E.R.speedLimit(r.tag,E.vehicle(B),dir===-1)||30)/3.6),turnHelp:false,practiceExamInside:true});
   let travelled=0;
   while(travelled<distance){
    const {x,y}=g;
    // Keep the signal clock active to disable automatic heading correction;
    // this test isolates the actual straight segment instead of selecting an exit.
    g.signal=1;g.signalAt=g.t;E.step(g,{gas:true},.05,false);steps++;
    const moved=Math.hypot(g.x-x,g.y-y);travelled+=moved;
    if(g.off||g.done||moved<1e-8){failures.push({road:r.id,name:r.name,dir,travelled,len:r.len,off:g.off,done:g.done,event:g.events.at(-1)});break;}
   }
   metres+=travelled;segments++;
   if(segments%1000===0)console.log('Full drive progress:',JSON.stringify({segments,steps,km:Math.round(metres/1000),failures:failures.length}));
  }
 }
 // The circular lane has changing tangents. Follow a full physical lap and
 // require a sample in every sector, in the legal direction, for each ring.
 let ringSegments=0,ringSteps=0,ringMetres=0;
 for(const ring of E.roundabouts){
  const arcs=E.roads.filter(r=>r.ring?.q===ring),first=arcs[0],g=E.fresh(B);
  Object.assign(g,E.ringPose(first,first.len/2),{v:4});
  const visited=new Set();let angle=Math.atan2(g.y-ring.y,g.x-ring.x),lap=0;
  for(let i=0;i<5000&&lap<2*Math.PI;i++){
   const {x,y}=g;E.step(g,{gas:true},.025,false);
   const radial=Math.atan2(g.y-ring.y,g.x-ring.x),advance=E.ang(angle-radial);
   assert.ok(advance>=-1e-7&&advance<.05&&Math.abs(Math.hypot(g.x-ring.x,g.y-ring.y)-ring.r)<first.width/2,'ring '+ring.id);
   const sector=arcs.find(r=>{const delta=(r.ring.start-radial+4*Math.PI)%(2*Math.PI);return delta<=r.ring.sweep+.00001;});
   if(sector)visited.add(sector.id);
   ringMetres+=Math.hypot(g.x-x,g.y-y);ringSteps++;lap+=advance;angle=radial;
  }
  assert.ok(lap>=2*Math.PI&&visited.size===arcs.length,'complete lap '+ring.id);ringSegments+=visited.size;
 }
 assert.equal(segments+ringSegments,report.directions);
 console.log('PASS complete legal ring laps:',JSON.stringify({rings:E.roundabouts.length,ringSegments,ringSteps,km:ringMetres/1000}));
 assert.deepEqual(failures,[]);console.log('PASS full segment integration:',JSON.stringify({segments,steps,km:metres/1000,traffic:false}));
}
