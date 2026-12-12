import assert from 'node:assert/strict';
import test from 'node:test';
import {drawQuestions,quizRevision,validPracticeAttempt} from '../src/norway/practiceQuiz.ts';
const units=Array.from({length:30},(_,i)=>({n:i+1,stage:Math.min(8,Math.floor(i/4)+1),checks:[{q:'Choice '+(i+1),yes:'Observed '+(i+1),no:'Assumed '+(i+1),why:'Explanation '+(i+1)}],selfCheck:{q:'Written '+(i+1),answer:'Model '+(i+1),why:'Reason '+(i+1)}}));
const attempt=(mock=false)=>({questions:drawQuestions(units,mock),answers:{},done:false});
test('restore the exact draw and order across all eight stages',()=>{
 for(let i=0;i<32;i++)for(const mock of [false,true]){
  const value=attempt(mock);assert.equal(value.questions.length,mock?16:60);
  assert(validPracticeAttempt(JSON.parse(JSON.stringify(value)),units,mock));
  const q=value.questions[0];value.answers[q.q]=q.options?q.options[0]:'Independent text';
  assert(validPracticeAttempt(value,units,mock));
  assert.equal(JSON.stringify(JSON.parse(JSON.stringify(value))),JSON.stringify(value));
 }
});
test('reject obsolete questions, changed answers and malformed snapshots',()=>{
 const base=attempt();
 const bad=[null,{},[],{...base,questions:null},{...base,answers:[]},{...base,done:'yes'},
 {...base,questions:[...base.questions,base.questions[0]]},{...base,questions:base.questions.slice(1)},
 {...base,answers:{unknown:'value'}},{...base,done:true},
 {...base,questions:base.questions.map((q,i)=>i===0?{...q,answer:'Obsolete model'}:q)},
 {...base,questions:base.questions.map((q,i)=>i===0?{...q,options:{}}:q)}];
 for(const value of bad)assert.equal(validPracticeAttempt(value,units,false),false);
 const choice=base.questions.find(q=>q.options),written=base.questions.find(q=>!q.options);
 assert.equal(validPracticeAttempt({...base,answers:{[choice.q]:'unknown option'}},units,false),false);
 assert.equal(validPracticeAttempt({...base,answers:{[written.q]:'a'.repeat(20001)}},units,false),false);
});
test('a mock attempt must retain one choice and one written question from every stage',()=>{
 const value=attempt(true);assert(validPracticeAttempt(value,units,true));
 assert.equal(validPracticeAttempt({...value,questions:value.questions.slice(1)},units,true),false);
 assert.equal(validPracticeAttempt(attempt(false),units,true),false);
});
test('persist completed feedback without promoting a written response to a graded result',()=>{
 const value=attempt();value.answers=Object.fromEntries(value.questions.map(q=>[q.q,q.options?q.options[0]:'Own reasoning']));value.done=true;
 assert(validPracticeAttempt(value,units,false));
 assert.equal(validPracticeAttempt({...value,answers:{...value.answers,[value.questions.find(q=>!q.options).q]:'  '}},units,false),false);
 assert(!('score' in value));
});
test('bank revision changes with assessed content and retains unrelated reading edits',()=>{
 const before=quizRevision(units,false);
 assert.equal(quizRevision(units.map(u=>({...u,body:'Revised reading'})),false),before);
 assert.notEqual(quizRevision(units.map((u,i)=>i?u:{...u,checks:[{...u.checks[0],yes:'Changed correct option'}]}),false),before);
 assert.notEqual(quizRevision(units,true),before);
});
