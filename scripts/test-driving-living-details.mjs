import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false});
const report={paths:E.footpaths.length,adrPasses:0,recoveryScenes:0,continuousFrames:0,blocked:0,restore:0};
assert.ok(report.paths>400);assert.ok(['property','park','trail'].every(kind=>E.footpaths.some(p=>p.kind===kind)));
for(const path of E.footpaths){
 assert.ok(path.width>=1&&path.width<=1.6);
 for(const seg of path.segments)assert.ok(E.propertySegmentClear(seg.A,seg.B,null,.8),'footpaths cannot run through buildings or water');
}
const roads=E.roads.filter(r=>!r.oneway&&!r.urban&&!r.motorway&&!r.expressway&&!r.ramp&&!r.station&&!r.feature.parking&&!r.feature.closed&&!r.waterCrossings?.length&&r.len>700&&r.width<14);
const id=Array.from({length:20},(_,i)=>'adr-fixture-'+i).find(id=>E.adrCargo({id,model:'tanker'}));
for(let i=0;i<64;i++){
 const r=roads[Math.floor(i*roads.length/64)],dir=i%2?1:-1,g=E.fresh(),u=r.len*.4,own=E.lane(r,dir,u),n={id:id+'-'+i,model:'tanker',kind:'car',road:r.id,dir:-dir,d:r.len-u-12,v:14};
 if(!E.adrCargo(n))n.id=id;
 Object.assign(g,own,{a:E.direct(r,dir).a,worldT:0});g.traffic=[n];E.adrEncounterTick(g);assert.equal(E.adrNotice(g),null,'approaching is not passing');
 n.d+=24;g.worldT=.5;E.adrEncounterTick(g);assert.ok(E.adrNotice(g));assert.equal(g.adrNotice.un,E.adrCargo(n).un);assert.equal(g.adrHistory.length,1);
 const stamp=g.adrNotice.at;n.d-=24;g.worldT=1;E.adrEncounterTick(g);assert.equal(g.adrNotice.at,stamp,'do not repeat one vehicle every frame');
 g.worldT=11;assert.equal(E.adrNotice(g),null);report.adrPasses++;
}
for(const variant of ['stationary','far-side','crashed','yaw-change']){
 const r=roads[0],g=E.fresh(),n={id,model:'tanker',kind:'car',road:r.id,dir:-1,d:r.len-212,v:variant==='stationary'?0:14,lateral:variant==='far-side'?40:undefined,crashed:variant==='crashed'};
 Object.assign(g,E.lane(r,1,200),{a:r.a,worldT:0});g.traffic=[n];E.adrEncounterTick(g);n.d+=24;g.worldT=.5;if(variant==='yaw-change')g.a+=.6;E.adrEncounterTick(g);assert.equal(E.adrNotice(g),null,variant+' must not invent a pass');
}
for(let i=0;i<64;i++){
 const yaw=i*Math.PI/32,camera=E.cameraView(0,0,yaw,1280,760,24,true,true),tx=Math.cos(yaw)*14,ty=Math.sin(yaw)*14;
 assert.ok((camera.eye.x-tx)*-Math.cos(yaw)+(camera.eye.y-ty)*-Math.sin(yaw)>0,'ADR rear faces the true camera, independently of its look-ahead target');
}
const milk=Array.from({length:30},(_,i)=>'milk-'+i).find(id=>E.tankerLoad({id,model:'tanker'})?.food);assert.ok(milk);assert.equal(E.adrCargo({id:milk,model:'tanker'}),null);assert.deepEqual(E.adrMarkings({id:milk,model:'tanker'}),[]);
assert.equal(E.adrCargo({id:'ordinary',model:'polonez'}),null);
for(const cargo of E.adrLoads){assert.ok(['1202','1203'].includes(cargo.un));assert.equal(cargo.label,'3');assert.ok(cargo.source.startsWith('https://dgg.bam.de/'));}
for(const mark of E.adrMarkings({model:'tanker'})){if(mark.kind==='orange'){assert.equal(mark.width,.4);assert.equal(mark.height,.3);}assert.equal(mark.normal[2],0,'all hazard signs stand vertically, not on the roof');}
for(let i=0;i<64;i++){
 const r=roads[Math.floor(i*roads.length/64)],g=E.fresh(),u=Math.min(r.len*.4,220),p=E.lane(r,1,u),w={...p,id:'recovery-fixture-'+i,road:r.id,dir:1,a:r.a,model:i%3?'polonez':'126p',kind:'car',length:4.4,width:1.8};
 Object.assign(g,E.lane(r,1,Math.max(15,u-80)),{a:r.a,worldT:0});g.traffic=[];const scene=E.createRecovery(g,w);assert.ok(scene.plan,'an unobstructed rear ramp should have a recovery plan');g.npcRecovery=[scene];let last=E.recoveryWreckPose(scene),loaded=false;
 for(let step=0;step<1000;step++){
  g.worldT+=.05;E.recoveryTick(g,scene,.05);const items=E.npcRecoveryVehicles(g),car=items.find(o=>o.n.id===w.id);assert.ok(car,'wreck cannot disappear during recovery');
  if(scene.elapsed>=4&&scene.elapsed<14){
   const truck=E.recoveryTruckPose(scene),side=-(car.p.x-truck.x)*Math.sin(truck.a)+(car.p.y-truck.y)*Math.cos(truck.a);
   assert.ok(Math.abs(side)<1e-6,'the winch pulls along the deck centreline');
   const crew=E.recoveryDetails(g);assert.equal(crew.workers.length,2);assert.equal(crew.triangles.length,1);
   if(scene.elapsed>6){assert.ok(crew.workers.some(o=>o.directing));assert.equal(crew.triangles[0].z,0);}
  }
  const gap=Math.hypot(car.p.x-last.x,car.p.y-last.y);assert.ok(gap<1,'winch and departure must be continuous, not a teleport: '+gap);assert.ok(Math.abs((car.p.z||0)-(last.z||0))<.15,'continuous ascent of the ramp');
  if(scene.elapsed<6)assert.ok(Math.hypot(car.p.x-w.x,car.p.y-w.y)<.001,'wreck stays at the collision point during arrival');
  if(scene.elapsed>=14){assert.ok(car.n.towed);assert.ok(Math.abs(car.p.z-.86)<1e-7);loaded=true;}
  last=car.p;report.continuousFrames++;
 }
 assert.ok(loaded&&scene.elapsed>=17,'arrive, lower ramp, winch, secure and depart');
 assert.ok(scene.departed>0);report.recoveryScenes++;
 const restored=E.fresh();Object.assign(restored,{x:g.x,y:g.y,a:g.a,worldT:g.worldT});E.restoreRecoveryState(restored,JSON.parse(JSON.stringify(g)));
 assert.equal(restored.npcRecovery.length,1);const resumed=E.recoveryWreckPose(restored.npcRecovery[0]);assert.ok(Math.hypot(resumed.x-last.x,resumed.y-last.y)<.001,'reload preserves the loaded car position');report.restore++;
}
// Two crashes must not send recovery trucks through each other.
{
 const r=roads[0],g=E.fresh();Object.assign(g,E.lane(r,1,70),{a:r.a,worldT:0});g.traffic=[];g.npcRecovery=[];
 for(const [i,u] of [200,212].entries()){const p=E.lane(r,1,u),scene=E.createRecovery(g,{...p,id:'multi-wreck-'+i,road:r.id,dir:1,a:r.a,kind:'car',length:4.5,width:1.85});g.npcRecovery.push(scene);}
 for(let i=0;i<1300;i++){g.worldT+=.05;for(const scene of g.npcRecovery)E.recoveryTick(g,scene,.05);const trucks=g.npcRecovery.filter(s=>s.plan).map(s=>({...E.recoveryTruckPose(s),length:8,width:2.4}));assert.ok(trucks.length<2||!E.npcContact(trucks[0],trucks[1]),'recovery trucks cannot overlap');}
 assert.ok(g.npcRecovery.some(s=>s.elapsed>=17),'at least one recovery completes while the other yields');
}
// A new obstacle blocks loading; moving it away resumes the same scene.
{
 const r=roads[0],g=E.fresh(),p=E.lane(r,1,200),scene=E.createRecovery(g,{...p,id:'blocked-load',road:r.id,dir:1,a:r.a,kind:'car',length:4.5,width:1.85});
 Object.assign(g,E.lane(r,1,70),{a:r.a,worldT:0});g.traffic=[];scene.elapsed=8;scene.crew=100;
 const candidate=E.recoveryWreckPose(scene,8.05);g.traffic=[{id:'obstacle',kind:'car',road:r.id,dir:1,d:150,v:0,parkingTrip:{path:{points:[{...candidate},{x:candidate.x+.01,y:candidate.y}],arc:[0,.01],length:.01},s:0}}];
 E.recoveryTick(g,scene,.05);assert.equal(scene.elapsed,8);assert.ok(scene.waiting);g.traffic=[];E.recoveryTick(g,scene,.05);assert.ok(scene.elapsed>8&&!scene.waiting);report.blocked++;
}
{
 const g=E.fresh();E.restoreRecoveryState(g,{npcRecovery:[{wreck:{id:'invalid',x:NaN,y:2,a:0}}],adrHistory:[{id:'evil',un:'9999',hazard:'XX',at:0}],damage:{severity:Infinity}});assert.deepEqual(g.npcRecovery,[]);assert.equal(g.adrNotice,null);assert.equal(g.damage,null);
}
console.log('PASS living map, ADR and persistent vehicle recovery',JSON.stringify(report));

 // Rendering-only appearance reuse must preserve every field and remain bounded
 // even after a long trip with many new pedestrian/vehicle IDs.
 {
  const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
  const start=html.indexOf('function citizenHash(id)'),end=html.indexOf('function citizenHeading(p,t)',start);
  assert.ok(start>=0&&end>start,'real citizen profile implementation must be present');
  const scope=vm.runInNewContext(html.slice(start,end)+';({citizenProfile,buildCitizenProfile,citizenProfileCache,CITIZEN_PROFILE_LIMIT})');
  const {citizenProfile:cached,buildCitizenProfile:build,citizenProfileCache:cache,CITIZEN_PROFILE_LIMIT:limit}=scope;
  const fixtures=[
   [{id:'person-1'},undefined],[{id:'person-1',role:'child'},undefined],
   [{id:'person-1',role:'adult',riding:'cycle'},undefined],
   [{id:'person-1',role:'adult',riding:'motorcycle'},undefined],
   [{id:'worker-1',role:'service',work:true,color:'#aabbcc'},'#111111'],
   [{id:'worker-1',role:'service',work:false},'#222222'],
   [{id:'worker-1',role:'service',work:false},'#333333'],
   [{id:1},undefined],[{id:null},undefined],[{},undefined],
   [{id:'person-1',child:true,color:'#f00'},undefined]
  ];
  for(const [actor,fallback] of fixtures){
   const before=JSON.stringify(actor),first=cached(actor,fallback);
   assert.deepEqual(first,build(actor,fallback),'cached appearance must equal original deterministic profile');
   assert.equal(cached({...actor,x:12,y:99,a:2},fallback),first,'movement and mirrors reuse appearance');
   assert.equal(JSON.stringify(actor),before,'rendering must not mutate actors');
  }
  assert.notEqual(cached({id:'person-1',role:'adult'}),cached({id:'person-1',role:'child'}));
  assert.equal(cached({id:'worker-1',role:'service'},'#222222'),cached({id:'worker-1',role:'service'},'#333333'),'a projection fallback tint cannot change the uniform');
  // A changing outfit must replace the same actor entry rather than allocate
  // hundreds of variant keys. Typed IDs remain independent.
  cache.clear();
  for(let i=0;i<200;i++){
   const p={id:'outfit',role:i%2?'adult':'service',color:'#'+i.toString(16)};
   assert.deepEqual(cached(p),build(p));
   assert.equal(cache.size,1,'one latest appearance per actor ID');
  }
  for(const id of [null,undefined,1,'1','undefined','null']){
   assert.deepEqual(cached({id}),build({id}),'typed identities must preserve the original profile');
  }
  cache.clear();
  const early=cached({id:'eviction-start'});
  assert.ok(limit>0&&limit<=2048);
  for(let i=0;i<limit+10;i++)cached({id:'unique-trip-'+i});
  assert.equal(cache.size,limit,'long trips cannot grow the cache indefinitely');
  const restored=cached({id:'eviction-start'});
  assert.notEqual(restored,early,'old entry must be evicted');
  assert.deepEqual(restored,early,'eviction must never change appearance');
  console.log('PASS bounded citizen appearance reuse: '+fixtures.length+' variants, '+limit+' maximum entries');
 }
