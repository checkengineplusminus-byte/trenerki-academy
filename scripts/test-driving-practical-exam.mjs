import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
import routes from '../public/academy/driving-practical-routes.js';
import exam from '../public/academy/driving-practical-exam.js';
import visuals from '../public/academy/driving-practical-visuals.js';
const E=worldEngine({population:false}),counts=exam.validateBank(E,routes);
assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),120);
for(const [cat,min] of Object.entries(exam.MINUTES)){
 const pool=routes.routes.filter(r=>r.category===cat);
 for(let a=0;a<pool.length;++a){
 const s=exam.create(E,routes,cat,1000,()=>(a+.5)/pool.length);
 assert.equal(s.routeId,pool[a].id);
 const v=E.vehicle(s.vehicleIndex), yard=E.practicePadFor(s.vehicleIndex);
 const possible=yard.exercises.filter(x=>!x.types||x.types.includes(v.type)).map(x=>x.id);
 for (const t of s.yardTasks)assert.ok(possible.includes(t),'unavailable exercise '+cat+' '+t);

 assert.equal(s.phase,'technical');assert.equal(exam.credential(s),null);
 for(let i=0;i<2;i++){const q=exam.currentQuestion(s),[x,y,w,h]=q.rect;assert.ok(exam.technicalTap(s,x+w/2,y+h/2,2000+i).ok);}
 assert.equal(s.phase,'readiness');assert.equal(exam.confirmReadiness(s,[]),false);assert.ok(exam.confirmReadiness(s,exam.readinessItems(cat).map((_,i)=>i)));
 const p=E.practicePadFor(s.vehicleIndex),g={x:p.cx,y:p.y+9,practice:{completed:s.yardTasks.slice(0,-1)}};assert.equal(exam.yardProgress(s,g,E),false);g.practice.completed=s.yardTasks;assert.ok(exam.yardProgress(s,g,E));
 const route=routes.routes.find(r=>r.id===s.routeId);assert.equal(route.minRoadSeconds,min*60);
 let now=3000;for(const [i,[id,dir,start,end]] of route.legs.entries()){
  const r=E.roads[id];for(let d=start;d<end;d+=3){now+=100;exam.roadProgress(s,route,{r,dir,u:dir===1?d:r.len-d},E,now);}
  now+=100;exam.roadProgress(s,route,{r,dir,u:dir===1?end:r.len-end},E,now);
 }
 assert.equal(s.cursor,route.legs.length-1);assert.ok(s.meters>=route.meters-1);
 if(s.phase==='road'){const [id,dir,start,end]=route.legs.at(-1),r=E.roads[id];exam.roadProgress(s,route,{r,dir,u:dir===1?end:r.len-end},E,now+100,true,0);}
 assert.equal(s.phase,'failed');assert.equal(s.timeMet,false,'fast sampled journey cannot qualify by waiting at the yard');assert.equal(exam.credential(s),null,'a too-short attempt cannot issue game credentials');
 }
 const wrong=exam.create(E,routes,cat,1000);exam.technicalTap(wrong,0,0,1500);exam.technicalTap(wrong,0,0,1600);assert.equal(wrong.phase,'failed');
 const expired=exam.create(E,routes,cat,1000);exam.technicalClock(expired,301000);assert.equal(expired.phase,'failed');
 const critical=exam.create(E,routes,cat,1000);critical.phase='road';exam.fault(critical,'collision','Kolizja',true);assert.equal(critical.phase,'failed');
}
console.log('PASS fixed 120 connected routes, technical time and tap checks, staged progression, route sequence and no early award',counts);

// Ensure that each lamp of a pair counts and the rider never sees a car cockpit.
const chosen=new Set(),scenes=new Map();
for(const cat of Object.keys(exam.MINUTES)){
 const bike=['AM','A1','A2','A'].includes(cat);
 for(let i=0;i<24;i++){
  const state=exam.create(E,routes,cat,1000,()=>(i+.5)/24);
  for(const id of state.questions){
   const q=exam.questions.find(q=>q.id===id);
   assert.equal(['bars','bike-rear'].includes(q.scene),bike,cat+' '+q.scene);
   chosen.add(id);scenes.set(q.scene,visuals.scene(q.scene,cat));
  }
 }
}
assert.equal(chosen.size,exam.questions.length);assert.equal(new Set(scenes.values()).size,6);
for(const q of exam.questions){
 const paired=['position','dipped','high','stop','indicator','bike-indicator'].includes(q.id);
 assert.equal(!!q.mate,paired,q.id+' paired controls');
 for(const [a,b,w,h] of [q.rect,q.mate].filter(Boolean)){
  const state={phase:'technical',questions:[q.id],question:0,technicalStarted:0,technicalPassed:[],wrong:0};
  assert.ok(exam.technicalTap(state,a+w/2,b+h/2,1000).ok,q.id);
  for(const other of exam.questions.filter(x=>x.scene===q.scene&&x.id!==q.id)){
   for(const [x,y,u,v] of [other.rect,other.mate].filter(Boolean))
    assert.ok(a+w<=x||x+u<=a||b+h<=y||y+v<=b,q.id+' overlaps '+other.id);
  }
 }
}
console.log('PASS six technical scenes, motorcycle-only questions, paired lights and separate touch targets');

// Reproduce a player stopping on a real signal-controlled road. Engine speed
// alone, the opposite carriageway and a stationary player off-route cannot
// be used to finish the mandatory driving time.
{
 const r=E.roads.find(r=>r.len>120&&E.rule(r,1)==='light'&&!r.feature.parking&&!r.feature.siteAisle&&!Number.isInteger(r.feature.practicePad));
 const at=r.len-E.approachStopDistance(r,1)-6;
 const route={id:'QA',legs:[[r.id,1,0,r.len]],meters:r.len,minRoadSeconds:999},loc={r,dir:1,u:at};
 const phase=t=>E.light(E.direct(r,1).to,t,r);
 const times=Array.from({length:44},(_,i)=>i),red=times.find(t=>phase(t)==='red'),green=times.find(t=>phase(t)==='green');
 const lead={id:'qa-queue',road:r.id,d:at+7,dir:1,kind:'car',model:'125p',v:0,lateral:r.width/4};
 function stopped({signal=green,traffic=[],point=loc,steps=80,speed=0}={}){
  const s={phase:'road',routeId:route.id,cursor:0,at:at-.5,meters:at-.5,roadMs:0,lastClock:null,roadStarted:true};
  const g=Object.assign(E.fresh(),E.lane(r,1,at),{traffic,worldT:signal});
  exam.roadProgress(s,route,loc,E,0,true,1,g);
  for(let i=1;i<=steps;i++)exam.roadProgress(s,route,point,E,i*100,true,speed,g);
  return s;
 }
 const lost=stopped({point:{...loc,dir:-1},signal:red});
 assert.equal(lost.roadMs,0);assert.match(exam.instruction(lost,route,E),/Wróć na trasę/);
 assert.equal(stopped({point:null}).roadMs,0);
 assert.equal(stopped({point:{...loc,propertyAccess:true}}).roadMs,0);
 assert.equal(stopped({speed:3}).roadMs,5000);
 assert.equal(stopped({signal:red}).roadMs,8000);
 assert.equal(stopped({traffic:[lead]}).roadMs,8000);
 assert.equal(stopped({traffic:[{...lead,dir:-1}]}).roadMs,5000);
 assert.equal(stopped({traffic:[{...lead,crashed:true}]}).roadMs,5000);
 assert.equal(stopped({traffic:[lead],steps:1210}).roadMs,120000);
}
console.log('PASS route clock pauses, short stops, traffic signals and bounded queue waits');

// Internal licence persistence and revocation never write points or currency.
for(const cat of Object.keys(exam.MINUTES)){
 const route=routes.routes.find(r=>r.category===cat),s=exam.create(E,routes,cat,1000,()=>0);
 for(let i=0;i<2;i++){const q=exam.currentQuestion(s),[x,y,w,h]=q.rect;exam.technicalTap(s,x+w/2,y+h/2,1100+i);}
 exam.confirmReadiness(s,exam.readinessItems(cat).map((_,i)=>i));
 const pad=E.practicePadFor(s.vehicleIndex);exam.yardProgress(s,{x:pad.cx,y:pad.y+9,practice:{completed:s.yardTasks}},E);
 let now=2000;
 // Progress each metre in order. Time is supplied as visible 100ms intervals;
 // the simulation below is a model test, not a physical-device driving claim.
 for(const [id,dir,start,end] of route.legs){
  const r=E.roads[id];
  for(let at=start;at<end;at+=3){
   const loc={r,dir,u:dir===1?at:r.len-at};
   for(let repeat=0;repeat<14;repeat++){now+=100;exam.roadProgress(s,route,loc,E,now,true,2.2);}
  }
  const loc={r,dir,u:dir===1?end:r.len-end};now+=100;exam.roadProgress(s,route,loc,E,now,true,2.2);
 }
 const [id,dir,start,end]=route.legs.at(-1),r=E.roads[id];
 exam.roadProgress(s,route,{r,dir,u:dir===1?end:r.len-end},E,now+100,true,0);
 assert.equal(s.phase,'passed',cat+' full in-game route');assert.equal(exam.credential(s)?.type,'DRIVE_GAME_LICENCE');
 const g=E.fresh(s.vehicleIndex);g.legalPoints=7;g.bank=317;g.finesPLN=200;g.worldT=5000;
 assert.equal(E.awardDrivingLicence(g,{...s,phase:'road'}),false);assert.equal(E.awardDrivingLicence(g,s),true);
 assert.equal(E.hasDrivingLicence(g,cat),true);assert.equal(E.offerRoadQuiz(g,'start'),false);assert.equal(E.roadQuizTick(g,1),false);
 const loaded=E.fresh(s.vehicleIndex);loaded.legalPoints=7;E.restoreDrivingLicences(loaded,JSON.parse(JSON.stringify(g)));assert.equal(E.hasDrivingLicence(loaded,cat),true);
 loaded.legalPoints=30;assert.equal(E.hasDrivingLicence(loaded,cat),true);loaded.legalPoints=31;assert.equal(E.hasDrivingLicence(loaded,cat),false);assert.equal(E.drivingLicence(loaded,cat).status,'revoked');
 assert.equal(E.offerRoadQuiz(loaded,'start',()=>0),true);E.restoreDrivingLicences(loaded,JSON.parse(JSON.stringify(loaded)));assert.equal(E.drivingLicence(loaded,cat).status,'revoked');
 assert.equal(E.awardDrivingLicence(loaded,s),true);assert.equal(E.hasDrivingLicence(loaded,cat),true);
 assert.equal(g.bank,317);assert.equal(g.finesPLN,200);assert.equal(g.legalPoints,7);
}
const malformed=E.fresh();E.restoreDrivingLicences(malformed,{licences:{B:{status:'licensed',routeId:'<script>',testVersion:1,awardedAt:0,penaltyBaseline:0}}});assert.equal(E.hasDrivingLicence(malformed,'B'),false);
const clock=exam.create(E,routes,'B',1000);clock.phase='road';clock.roadStarted=true;exam.activeClock(clock,1000,true,true);exam.activeClock(clock,100000,true,true);assert.equal(clock.roadMs,0,'background gaps never count');exam.activeClock(clock,100100,true,true);assert.equal(clock.roadMs,100);exam.activeClock(clock,100200,false,true);exam.activeClock(clock,100300,true,true);assert.equal(clock.roadMs,100,'hidden intervals never count');
console.log('PASS 16 category game licences, full routes, persistence, revocation, re-test, quiz suppression and isolated wallets');

// Exercise the actual yard evaluator for each category; a fake completion list
// above is only a unit fixture for the session state machine.
for(const cat of Object.keys(exam.MINUTES)){
 const index=E.R.vehicles.findIndex(v=>v.cat===cat),pad=E.practicePadFor(index),g=E.fresh(index);
 Object.assign(g,{practicalExamActive:true,practicalExamPhase:'yard',practicalYardTasks:exam.taskIds(cat),x:pad.cx,y:pad.y+9});
 const tasks=pad.exercises.filter(x=>(!x.types||x.types.includes(E.vehicle(index).type))&&exam.taskIds(cat).includes(x.id));
 for(const task of tasks){
  Object.assign(g,task.start,{v:0,t:g.t+2});E.practiceGuide(g);
  for(const [i,point] of task.forward.entries()){
   Object.assign(g,point,{v:0,t:g.t+.1});E.practiceGuide(g);
   if(task.hill&&i===task.stopAt){g.v=.5;g.y+=.1;E.practiceGuide(g);}
  }
  if(task.reverse)for(const point of task.forward.slice().reverse()){Object.assign(g,point,{v:0,t:g.t+.1});E.practiceGuide(g);}
  assert.ok(g.practice?.completed.includes(task.id),cat+' actual yard '+task.id+' '+JSON.stringify(g.practice));
 }
 assert.equal(g.practice.completed.length,tasks.length,cat+' yard complete');
}
console.log('PASS actual ordered yard paths for all 16 categories, including reversing and controlled hill starts');
