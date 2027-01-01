import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import Q from '../public/academy/driving-junior.js';
const E=engine({population:false}),g=Object.assign(E.fresh(),{kidsMode:true});
const deck=new Set(),recent=[];
for(let i=0;i<Q.count;i++){
 const q=Q.read(i,[0,2,1]);
 assert.equal(q.correct,0);
 assert.equal(new Set(q.options).size,3);assert.ok(q.explanation.length>12);
 deck.add(q.text);
}
assert.equal(deck.size,80);
for(let i=0;i<1000;i++){
 assert.ok(E.offerRoadQuiz(g,'start'));
 const q=E.roadQuizQuestion(g);
 assert.ok(q.junior);assert.ok(!recent.includes(q.text));
 assert.deepEqual(q,E.roadQuizQuestion(g));
 if(i%13===0){
  const copy=JSON.parse(JSON.stringify(g));
  E.restoreRoadQuiz(g,copy);assert.deepEqual(E.roadQuizQuestion(g),q);
 }
 recent.push(q.text);if(recent.length>20)recent.shift();
 assert.ok(E.answerRoadQuiz(g,q.correct).ok);
}
g.kidsMode=false;E.offerRoadQuiz(g,'start');
const adult=E.roadQuizQuestion(g);assert.ok(!adult.junior&&adult.lesson);
assert.ok(E.answerRoadQuiz(g,adult.correct).ok);g.kidsMode=true;
g.mission={id:1,category:'B',phase:'quiz'};
let q=E.missionQuestion(g);assert.ok(q.junior);assert.ok(E.answerMission(g,q.correct));
g.mission=null;g.accident={phase:'quiz',ids:[0,1,2],orders:[[0,1,2],[2,1,0],[1,0,2]],index:0};
for(let i=0;i<3;i++){
 const a=E.accidentQuestion(g);assert.ok(a.junior);
 assert.ok(E.answerAccident(g,a.correct));assert.equal(E.accidentQuestion(g).result.explanation,a.explanation);
 assert.ok(E.nextAccidentQuestion(g));
}
g.accident=null;Object.assign(g,{x:E.stations[0].x,y:E.stations[0].y,v:0,fuel:1});
assert.ok(E.fuelQuizStart(g));for(let i=0;i<3;i++){const f=E.fuelQuizQuestion(g);assert.ok(f.junior);assert.ok(E.fuelQuizAnswer(g,f.correct).ok);}
const word=E.wordExam(g);
assert.equal(word.junior,true);assert.equal(word.ids.length,10);assert.equal(new Set(word.ids).size,10);
for(let i=0;i<10;i++){
 const a=E.wordQuestion(word);assert.ok(a.junior&&a.why);
 word.selected=a.correct;assert.ok(E.wordAdvance(word,Date.now(),true));
 assert.deepEqual(Q.resume(JSON.parse(JSON.stringify(word))),word);
}
assert.equal(E.wordScore(word).score,10);
assert.equal(E.hasDrivingLicence(g),false);
console.log('PASS 80 original questions, 1000 draws and 77 reloads with a 20-question cooldown, mission, accident, fuel, review and adult profile');
