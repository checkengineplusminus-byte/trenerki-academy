// Logical and routing regression. The 95 field assignments are traversed
// separately in test-driving-assignments.mjs with the real movement module.
import assert from "node:assert/strict";
import worldEngine from "../public/academy/driving-world-engine.js";
const E=worldEngine({population:false});
const classes=[...new Set(E.R.vehicles.map(v=>v.cat))];
const ids=E.missions.map(m=>m.id);
assert.deepEqual(ids,Array.from({length:100},(_,i)=>i+1));
for(const key of ["title","goal"])assert.equal(new Set(E.missions.map(m=>m[key])).size,100);
for(const m of E.missions){assert.ok(m.chapter);assert.equal(m.id,m.km);}
const copy=g=>{
 const a=E.fresh(g.index);a.dist=g.dist;a.bank=g.bank;
 E.restoreMissionState(a,JSON.parse(JSON.stringify(g)));return a;
};
let nQuestions=0;
for(const [index,v] of E.R.vehicles.entries()){
 const g=E.fresh(index),questions=new Set();
 for(const id of ids){
  g.mission={id,category:v.cat,phase:"quiz"};
  const q=E.missionQuestion(g);
  assert.equal(q.category,v.cat);assert.ok(q.explanation.length>20);
  assert.doesNotMatch(JSON.stringify(q),/@[a-z]|NaN|undefined/);
  assert.equal(new Set(q.options).size,3);assert.ok(q.options[q.correct]);
  questions.add(q.text);nQuestions++;
 }
 assert.equal(questions.size,100);
}
console.log("PASS",nQuestions,"vehicle/mission combinations including numeric variants");
let planned=0,paused=0;
for(const cat of classes){
 const index=E.R.vehicles.findIndex(v=>v.cat===cat);
 for(const spec of E.missions.slice(0,5)){
  let g=E.fresh(index);g.missionCompleted={[cat]:ids.slice(0,spec.id-1)};
  assert.ok(!E.startMission(g,spec.id+1));
  assert.ok(E.startMission(g,spec.id));
  const route=E.missionPlan(g);
  assert.ok(route&&E.missionRouteCovers(route,spec.kind),cat+" · "+spec.id);
  assert.ok(route.legs.every(l=>E.gpsAllowed(E.roads[l.road],l.dir,index)));planned++;
  g.dist+=130;assert.ok(E.pauseMission(g));g.dist+=1300;
  assert.equal(E.missionPlan(g),null);assert.equal(E.missionMarker(g),null);
  assert.equal(E.missionCanInteract(g),false);assert.equal(E.missionQuestion(g),null);
  assert.equal(E.missionDistance(g).meters,130);
  const last=route.legs.at(-1),target=g.mission.target;
  const cur={r:E.roads[last.road],dir:last.dir,u:target.u};
  E.missionObserve(g,cur,cur,.05);assert.equal(g.mission.phase,"drive");assert.equal(g.mission.seen,false);
  g=copy(g);assert.equal(g.mission.paused,true);
  assert.equal(E.missionDistance(g).meters,130);assert.ok(E.startMission(g,spec.id));
  assert.equal(g.mission.paused,false);assert.equal(E.missionDistance(g).meters,130);
  g.dist+=300;const fresh=E.fresh(index);E.carryMissions(fresh,g);
  assert.equal(E.missionDistance(fresh).meters,430);assert.equal(E.nextMission(fresh).id,spec.id);
  fresh.dist+=20;assert.equal(E.missionDistance(fresh).meters,450);paused++;
 }
}
console.log("PASS",planned,"pilot routes with the required traffic situations and",paused,"manual suspension, reload, resume and round carry checks");
{
 const g=E.fresh(),B=g.index,A=E.R.vehicles.findIndex(v=>v.cat==="A");
 assert.ok(E.startMission(g,1));g.dist+=400;
 assert.ok(E.switchVehicle(g,A));g.dist+=2000;
 assert.ok(E.startMission(g,1));g.dist+=270;
 const h=copy(g);
 assert.ok(E.switchVehicle(h,B));assert.equal(E.missionDistance(h).meters,400);
 h.dist+=75;assert.equal(E.missionDistance(h).meters,475);
 assert.ok(E.pauseMission(h));assert.ok(E.switchVehicle(h,A));assert.equal(E.missionDistance(h).meters,270);
 h.dist+=220;assert.ok(E.switchVehicle(h,B));assert.ok(h.mission.paused);
 assert.equal(E.missionDistance(h).meters,475);
 const f=E.fresh(B);E.carryMissions(f,h);
 assert.ok(E.startMission(f,1));assert.equal(E.missionDistance(f).meters,475);
 assert.ok(E.switchVehicle(f,A));assert.equal(E.missionDistance(f).meters,490);
}
{
 // The pre-distance M6 save may already be at a delivery. Its stage and
 // destination must survive, but the player cannot claim it at 0 km.
 const g=E.fresh();g.missionCompleted={B:[1,2,3,4,5]};
 assert.ok(E.startMission(g,6));g.mission.stage=1;
 const target=E.gpsSiteTarget(E.urbanSites.find(s=>s.kind==="clinic").id);
 g.mission.target=target;delete g.mission.paused;
 const r=E.roads[target.road],a=E.direct(r,1).a;
 Object.assign(g,E.lane(r,1,target.u),{a});
 assert.equal(E.missionInteract(g),false);
 const h=copy(g);Object.assign(h,{x:g.x,y:g.y,a:g.a});
 assert.equal(h.mission.stage,1);assert.equal(h.mission.target.site,target.site);
 assert.ok(E.missionPlan(h));assert.ok(h.mission.target.via);assert.equal(h.mission.target.next.site,target.site);
 const oldQuiz=copy(g);oldQuiz.mission.phase="quiz";
 const restored=copy(oldQuiz);assert.equal(restored.mission.phase,"quiz");
 const q=E.missionQuestion(restored);assert.ok(q);
 assert.equal(E.answerMission(restored,(q.correct+1)%3),false);assert.equal(restored.bank,-1);
 assert.equal(E.nextMission(restored).id,7);assert.ok(!E.answerMission(restored,q.correct));
 assert.equal(restored.bank,-1);
}
{
 const g=E.fresh();g.missionCompleted={B:ids.slice(0,99)};
 assert.ok(E.startMission(g,100));assert.ok(E.missionPlan(g));
 assert.ok(E.pauseMission(g));g.dist+=5000;
 const h=copy(g);assert.equal(E.missionDistance(h).remaining,100000);
 assert.ok(E.startMission(h,100));h.dist+=100000;h.mission.phase="quiz";
 assert.equal(E.answerMission(h,E.missionQuestion(h).correct),true);
 assert.equal(h.bank,100);assert.equal(E.nextMission(h),null);
 assert.equal(E.answerMission(h,1),false);assert.equal(copy(h).bank,100);
}
console.log("PASS inactive categories, M6 legacy checkpoints, wrong-answer continuation and M100 one-time award");
const finals=new Set();
for(const [index,v] of E.R.vehicles.entries()){
 const g=E.fresh(index);
 g.missionCompleted={[v.cat]:ids.slice(0,99)};
 assert.ok(E.startMission(g,100));
 g.mission.phase='quiz';g.dist=100000;
 const q=E.missionQuestion(g);finals.add(q.text.split(' · ').at(-1));
 assert.ok(E.answerMission(g,q.correct));
 const finished=copy(g);
 assert.equal(E.nextMission(finished),null);
 assert.equal(finished.bank,100);
 assert.ok(!E.startMission(finished,100));
}
assert.equal(finals.size,8);
console.log("PASS airport final by vehicle type, completed campaign reload and reward lock");
