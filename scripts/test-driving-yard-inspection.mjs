// Test the actual entry trigger and the same diagrams as the browser.
import assert from "node:assert/strict";
import X from "../public/academy/driving-practical-exam.js";
import V from "../public/academy/driving-practical-visuals.js";
import engine from "../public/academy/driving-world-engine.js";
const E=engine({population:false}),g=E.fresh(E.defaultVehicle);
const enter=(g,manual=false)=>E.practiceExamTick(g,()=>0,manual);
const p=E.practiceSite,stop={x:p.x+20,y:p.y+20,v:0};
const point=(s,[x,y,w,h])=>X.pointInspection(s,x+w/2,y+h/2);
const snapshot=g=>JSON.parse(JSON.stringify(g));
const ids=new Set();
for(const v of E.R.vehicles){
 const bike=["motorcycle","moped"].includes(v.type);
 for(let visit=0;visit<36;visit++){
  const state=X.startInspection(v,visit);
  for(const id of state.ids){
   const q=X.inspectionQuestion(state);
   ids.add(q.id);
   assert.equal(q.id,id);
   assert.equal(q.id.startsWith("bike-"),bike);
   if(v.model==="126p")assert.notEqual(id,"coolant");
   if(["bus","hgv"].includes(v.type))assert.notEqual(id,"brake-fluid");
   assert.ok(X.inspectionAdvice(q)?.length>40,id);
   assert.match(V.scene(q.scene,v.cat),/<svg viewBox="0 0 600 338"/);
   assert.equal(X.pointInspection(state,NaN,.1),false);
   assert.equal(X.pointInspection(state,-.01,.75),false);
   assert.ok(X.pointInspection(state,.01,.01));
   assert.equal(X.nextInspection(state),false);
   assert.equal(state.hit,false);
   assert.ok(point(state,q.mate||q.rect));
   assert.equal(state.hit,true);
   assert.equal(point(state,q.rect),false);
   assert.ok(X.nextInspection(state));
  }
  assert.equal(X.inspectionQuestion(state),null);
  assert.equal(state.missed,3);
 }
}
assert.deepEqual(ids,new Set(X.questions.map(q=>q.id)));
assert.equal(X.restoreInspection(E.vehicle(g.index),{ids:["<img>","oil"],step:0}),null);
const shown=[];
for(let i=0;i<4;i++){
 Object.assign(g,stop,{v:3});
 assert.ok(E.roadQuizTick(g,.025,()=>0));
 assert.equal(g.v,0);
 assert.equal(E.answerRoadQuiz(g,0),null,"legacy text buttons cannot skip the inspection");
 const state=g.practiceExam.inspection;
 shown.push(state.ids[0]);
 assert.equal(E.roadQuizQuestion(g).diagram.id,state.ids[0]);
 X.pointInspection(state,.1,.01);
 const restored=E.fresh(E.defaultVehicle);Object.assign(restored,stop);E.restoreRoadQuiz(restored,snapshot(g));
 assert.deepEqual(restored.practiceExam.inspection,state);
 for(const id of state.ids){
  const q=E.roadQuizQuestion(g).diagram;
  assert.equal(q.id,id);
  point(state,q.rect);
  E.restoreRoadQuiz(restored,snapshot(g));
  assert.deepEqual(restored.practiceExam.inspection,state);
  X.nextInspection(state);
 }
 delete g.practiceExam.inspection;
 for(let n=0;n<5;n++){
  const q=E.roadQuizQuestion(g);
  assert.equal(q.number,n+1);assert.equal(q.total,5);
  assert.equal(E.answerRoadQuiz(g,q.correct).ok,true);
 }
 assert.equal(g.bank,(i+1)*25);
 assert.equal(enter(g),false);
 g.x=p.x-16;assert.equal(enter(g),false);
}
assert.deepEqual(new Set(shown),new Set(["oil","brake-fluid","coolant","washer"]));
g.licences.B={status:"licensed",testVersion:1,penaltyBaseline:0,routeId:"KA-001",awardedAt:0};
Object.assign(g,stop);
assert.equal(enter(g),false,"earned licence still suppresses automatic questions");
g.v=1;assert.equal(enter(g,true),false);g.v=0;
assert.ok(enter(g,true),"optional repeat on the pad");
const loaded=E.fresh(E.defaultVehicle);Object.assign(loaded,stop);
E.restoreDrivingLicences(loaded,snapshot(g));E.restoreRoadQuiz(loaded,snapshot(g));
assert.deepEqual(loaded.practiceExam,g.practiceExam);
assert.equal(E.roadQuizTick(loaded,.025),false);
assert.ok(E.roadQuizQuestion(loaded).diagram);
console.log("PASS",ids.size,"technical tasks,",E.R.vehicles.length,"vehicles, gate trigger, retry, reload, repeat and unchanged 5-question scores");
