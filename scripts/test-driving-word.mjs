import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false});
const g=E.fresh(E.defaultVehicle),origin=E.locate(g.x,g.y,g.a);
assert.equal(E.wordCentres.length,10);
assert.equal(new Set(E.wordCentres.map(c=>c.town)).size,10);
assert.ok(!E.wordBay(g));
for(const c of E.wordCentres){
 const target=E.gpsSiteTarget(c.id,g.index),route=E.gpsPlan(origin,target,g.index);
 assert.ok(route?.meters>0,c.id);
 assert.equal(E.wordBay(c).id,c.id);
 assert.equal(E.wordBay(E.lane(E.roads[c.road],1,c.u,-1.8)),null);
 assert.equal(E.parkedNear(c.x,c.y,10,g).length,0);
}
const c=E.wordCentres[0],begin=1700000000000;
let runs=0;
for(const [index,v] of E.R.vehicles.entries()){
 const driver={...c,index};
 const a=E.wordExam(driver,c,begin);
 assert.equal(new Set(a.ids).size,32);
 let now=begin;
 for(let i=0;i<32;i++){
  const q=E.wordQuestion(a);
  assert.equal(q.options.length,i<20?2:3);
  assert.equal(a.reading,i<20);
  if(a.reading){assert.equal(E.wordTiming(a).until-now,20000);E.wordAdvance(a,++now,true);}
  assert.equal(E.wordTiming(a).until-now,i<20?15000:50000);
  assert.equal(E.wordAdvance(a,now,true),false);
  a.selected=q.correct;
  E.wordAdvance(a,++now,true);
  if(i===12){
   E.restoreWord(driver,JSON.parse(JSON.stringify({wordQuiz:a})),now);
   assert.deepEqual(driver.wordQuiz,a);
  }
 }
 assert.deepEqual(E.wordScore(a),{score:74,hits:32,base:46,missed:0,total:32,max:74,passed:true});
 let budget=6;
 for(let i=0;i<32&&budget>0;i++){
  const q=E.wordQuestion(a,i);
  if(q.points<=budget){a.answers[i]=-1;budget-=q.points;}
 }
 assert.equal(E.wordScore(a).score,68);
 assert.ok(E.wordScore(a).passed);
 a.answers[a.answers.findIndex(n=>n>=0)]=-1;
 assert.ok(!E.wordScore(a).passed);
 const test=E.wordExam(driver,null,begin);
 assert.equal(new Set(test.ids).size,10);
 assert.equal(E.wordTiming(test),null);
 assert.equal(E.wordAdvance(test,begin+1e7),false);
 for(let i=0;i<10;i++){
  const q=E.wordQuestion(test);assert.ok(q.text&&q.options[q.correct]);
  test.selected=q.correct;E.wordAdvance(test,begin+i+1,true);
  E.restoreWord(driver,JSON.parse(JSON.stringify({wordQuiz:test})),begin+i+1);
  assert.deepEqual(driver.wordQuiz,test);
 }
 assert.equal(E.wordScore(test).score,10);runs++;
}
const a=E.wordExam(g,c,begin);
assert.equal(E.wordAdvance(a,begin+20000),true);assert.equal(a.reading,false);
a.selected=0;E.wordAdvance(a,begin+35000);assert.deepEqual(a.answers,[0]);
E.wordAdvance(a,begin+1500000);assert.equal(a.answers.length,32);
assert.equal(E.wordScore(a).missed,31);
for(const [speed,major] of [[2,false],[28,true]]){
 const car=E.fresh(E.defaultVehicle),r=E.roads.find(r=>!r.urban&&!r.oneway&&!r.station&&!r.feature.closed&&r.len>1600&&r.width>8);
 const hit={id:'word-qa',kind:'car',model:'125p',dir:1,d:300,road:r.id,v:0,wait:0};
 const p=E.npcPoint(hit);
 Object.assign(car,E.orientedPoint(p.x,p.y,r.a,-(E.vehicle(car.index).length+E.actorLength(hit))/2+.02,0),{a:r.a,v:speed,traffic:[hit],worldT:begin/1000,t:10,roadQuiz:null});
 E.startAccident(car,{x:car.x,y:car.y,a:car.a},()=>.3,hit);
 assert.equal(E.seriousCollision(car.accident),major);
 for(let i=0;i<3;i++){E.answerAccident(car,0);E.nextAccidentQuestion(car);}
 for(let i=0;car.accident&&i<150;i++)E.tickAccident(car,.2);
 assert.ok(!car.accident);
 assert.equal(!!car.wordQuiz,major);
 if(major){
  assert.equal(car.wordQuiz.ids.length,10);
  for(let i=0;i<10;i++)E.step(car,{gas:true},.025,true,false);
  assert.equal(car.v,0);
 }
}
console.log('PASS 10 routed WORD bays,',runs,'vehicles, 32 questions, 68/74, countdown, reload, 10-question restart after heavy impact only.');
