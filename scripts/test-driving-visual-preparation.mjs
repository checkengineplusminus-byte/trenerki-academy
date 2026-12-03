import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false});let lights=0,questions=0,details=0;
for(const [index,v] of E.R.vehicles.entries()){
 for(const conditions of [{level:1},{level:1,wet:1},{level:.1},{level:1,rain:.01},{level:1,mist:.01},{level:1,tunnel:true}]){
  const l=E.vehicleLighting(v,conditions);assert.ok(l.front,'every active motor vehicle has working front lighting');
  if(conditions.level<.62||conditions.rain||conditions.mist||conditions.tunnel)assert.ok(l.mode==='dipped'&&l.rear&&l.beam);
  if(v.model)assert.equal(l.mode,'dipped','historic models use dipped beams instead of invented DRL');lights++;
 }
 const g=E.fresh(index),pool=E.preparationPool(g),texts=new Set();assert.ok(pool.length>=11,'each category has at least eleven applicable preparation scenarios');
 g.roadQuizSeen=[0,1,2];
 for(let i=0;i<pool.length;i++){
  assert.ok(E.offerRoadQuiz(g,'start',()=>.3));const q=E.roadQuizQuestion(g);
  assert.ok(q.lesson&&q.lesson.steps.length===3);assert.ok(!texts.has(q.text),'no repeated preparation question within its category pool');texts.add(q.text);
  if(['moped','motorcycle','quad'].includes(v.type)){assert.notEqual(q.lesson.scope,'cabin');assert.ok(!['seat','snow','washer','reverse'].includes(q.lesson.art),'car-only equipment stays out of open vehicle preparation');}
  if(q.lesson.scope==='trailer')assert.ok(v.trailer);
  const saved=JSON.parse(JSON.stringify(g)),restored=E.fresh(index);E.restoreRoadQuiz(restored,saved);assert.equal(E.roadQuizQuestion(restored).text,q.text);
  const before=g.bank,result=E.answerRoadQuiz(g,q.correct);assert.ok(result.ok);assert.equal(g.bank,before+5);assert.equal(E.answerRoadQuiz(g,q.correct),null,'single award');questions++;
 }
 assert.ok(E.offerRoadQuiz(g,'start',()=>.3));assert.ok(g.roadQuizSeen.includes(0)&&g.roadQuizSeen.includes(1)&&g.roadQuizSeen.includes(2),'preparation cycle preserves unrelated red-light history');
}
assert.equal(E.preparationLessons.length,25);assert.equal(new Set(E.preparationLessons.map(l=>l.art)).size,25);assert.equal(new Set(E.preparationLessons.map(l=>l.row[0])).size,25);
const legacy=E.fresh();E.restoreRoadQuiz(legacy,{roadQuiz:{kind:'start',id:0,order:[0,1,2]}});assert.equal(legacy.roadQuiz,undefined,'obsolete generic start questions are replaced on next start');
for(const r of E.roads){const all=E.roadSurfaceDetails(r);for(const d of all){assert.ok(Number.isFinite(d.x)&&Number.isFinite(d.y)&&d.d>=14&&d.d<=r.len-14);assert.ok(Math.abs(d.lateral)+(d.kind==='manhole'?.46:.2)<=r.width/2+.001);assert.ok(!r.motorway&&!r.ramp&&!r.feature.roundabout);details++;}}
assert.ok(details>1000);assert.equal(E.roadSurfaceDetails(E.roads.find(r=>r.motorway)).length,0);
console.log('PASS appearance support:',JSON.stringify({lightStates:lights,categoryPreparationQuestions:questions,uniqueLessons:25,roadDetails:details}));
