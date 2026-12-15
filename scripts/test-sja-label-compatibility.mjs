// Run with two private directories of SJA path fixtures, before and after a label-only edit.
// Exercise every saved option, including index zero. Never commit fixture directories.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lessonChoices} from '../src/norway/lessonChoices.mjs';
import {loadDraft,writeDraft,draftKey} from '../src/norway/pilotDraft.ts';
import {submittedWork} from '../src/norway/submittedWork.ts';
const [previous,updated]=process.argv.slice(2);
assert(previous && updated && previous!==updated,'Pass two distinct fixture directories');
let mem=new Map();
global.window={sessionStorage:{setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k),getItem:k=>mem.get(k)}};
let user='SJA-QA',slug='no-sja-risikovurdering';
let report=[];
for(let k of ['pl','nb','en']){
 const read=d=>JSON.parse(readFileSync(d+'/path-'+k+'.json')).steps.filter(x=>x.task.lesson?.options?.length);
 const before=read(previous),after=read(updated);
 assert.equal(before.length,24);assert.equal(after.length,24);
 assert.equal(new Set(after.map(s=>s.number)).size,24);
 const key=draftKey(user,slug,k);
 let ranks=[0,0,0],restored=0,submitted=0,positions=[0,0,0];
 for(let item of after){
  const prev=before.find(z=>z.number===item.number);
  const state=p=>({kind:'lesson',number:p.number,status:p.task.lesson.submissionStatus||'open',material:p.task.lesson,question:p.task.lesson.question,feedback:p.task.lesson.feedback});
  let a=state(prev),b=state(item),y=item.payload.answer,o=b.material.options;
  assert.equal(a.question,b.question);
  assert.equal(y,prev.payload.answer);
  assert.equal(a.material.options.length,o.length);
  assert.equal(a.material.exercise,b.material.exercise);
  assert.equal(a.material.homework,b.material.homework);
  assert(o.every(label=>!/^(tak|nie|ja|nei|yes|no)\b/iu.test(label.trim())));
  assert.equal(new Set(o).size,3);
  assert.equal(o.filter(x=>x.length===o[y].length).length,1);
  ranks[o.filter(x=>x.length<o[y].length).length]++;
  for(let j=0;j<100;j++){
   let old=lessonChoices(a.material.options,user+j,item.number),now=lessonChoices(o,user+j,item.number);
   assert.deepEqual(old.map(x=>x.id),now.map(x=>x.id));positions[now.findIndex(x=>x.id===String(y))]++;
  }
  for(let [id] of o.entries()){
   let form={answer:String(id),exercise:'row 1\nrow 2 | value',homework:'Homework version A – ł ø'};
   assert(writeDraft(key,a,{form,rows:5}));
   assert.deepEqual(loadDraft(key,b).form,form);restored++;
   assert.deepEqual(submittedWork({...b,response:{...form,answer:id}}).form,form);submitted++;
  }
 }
 assert.deepEqual(ranks,[8,8,8]);
 report.push({k,ranks,restored,submitted,positions});
}
console.log(JSON.stringify(report));
