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

import {createHash} from 'node:crypto';
import {createLiftPromptRestorer} from '../src/norway/liftPromptCompatibility.ts';

test('reviewed Lift photo prompt changes preserve written and choice attempts without crossing scopes',async()=>{
 for(const kind of ['written','choice']){
  const previous=kind==='written'?{q:'Synthetic original question',answer:'Sample answer',why:'Sample reason'}:
   {id:'Synthetic original question',kind:'choice',title:'Synthetic original question',options:[{id:'yes',text:'A'},{id:'no',text:'B'}],correct:['yes'],explanation:'Sample explanation'};
  const current=kind==='written'?{...previous,q:'Synthetic clarified question'}:{...previous,id:'Synthetic clarified question',title:'Synthetic clarified question'};
  const tup=v=>kind==='written'?['written',v.q,v.answer,v.why]:['choice',v.id,v.title,v.options.map(o=>[o.id,o.text]),v.correct,v.explanation];
  const hash=v=>createHash('sha256').update(JSON.stringify([14,2,'pl',tup(v)])).digest('hex');
  const restore=createLiftPromptRestorer(new Map([[hash(current),hash(previous)]]));
  const scope=JSON.stringify(['fake-account-a','no-lift-teori','pl'])+'|"lesson:14"|"photo:2"';
  const id=v=>(kind==='written'?'written:'+v.q:'activity:'+v.id);
  const prefix='ta:norway-practice:v1:'+scope+'|';
  const value=kind==='written'?{draft:'Synthetic learner response',show:true}:{selected:['no'],done:true,point:''};
  const item={key:prefix+JSON.stringify(id(previous)),raw:JSON.stringify({revision:JSON.stringify(previous),value})};
  const readonly=async p=>{assert.equal(p,prefix);return[item]};
  assert.deepEqual(await restore(scope,id(current),JSON.stringify(current),null,readonly),value);
  assert.equal(await restore(scope.replace('fake-account-a','fake-account-b'),id(current),JSON.stringify(current),null,async()=>[item]),undefined);
  assert.equal(await restore(scope.replace('photo:2','photo:3'),id(current),JSON.stringify(current),null,async()=>[item]),undefined);
  assert.equal(await restore(scope.replace('"pl"]','"nb"]'),id(current),JSON.stringify(current),null,async()=>[item]),undefined);
  const changed=kind==='written'?{...current,answer:'Other answer'}:{...current,correct:['no']};
  assert.equal(await restore(scope,id(current),JSON.stringify(changed),null,readonly),undefined);
  assert.equal(await restore(scope,id(current),JSON.stringify(current),{revision:'newer',value:{}},readonly),undefined);
  assert.equal(await restore(scope,id(current),JSON.stringify(current),null,async()=>[{...item,key:prefix+'"written:another"'}]),undefined);
 }
});
