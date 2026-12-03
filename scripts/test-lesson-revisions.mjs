import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {isCurrentLessonAttempt} from '../src/learning/lesson-attempts.js';

const revision='2026-12-03T10:00:00.000Z';
const before='2026-12-03T09:59:59.999Z',after='2026-12-03T10:00:00.001Z';
const guide=readFileSync(new URL('../supabase/functions/ta-lesson-guide/index.ts',import.meta.url),'utf8');
const support=readFileSync(new URL('../public/academy/support-routing.js',import.meta.url),'utf8');
function harness({mode='case',time=after,completed=false,owned=true,number=0,extraMaterial={},attemptCorrect=true}={}){
 let handler;
 const q={question:'Which action matches the taught condition?',options:['Check the recorded result','Guess without data','Skip the verification','Ask someone else to guess'],correct:0};
 const material={...(mode==='case'?{learning:q}:mode==='construction'?{construction:{roleplay:q}}:mode==='keyboard'?{shortcuts:[{combo:'CTRL+A'},{combo:'CTRL+C'},{combo:'CTRL+V'}]}:{lesson_kind:'stage_checkpoint',redteam_quiz:q}),...extraMaterial};
 const lesson={lesson_no:number,title_pl:'Revision test',updated_at:revision,material};
 const tables={ta_enrollments:owned?[{id:'access'}]:[],ta_lessons:[lesson],ta_learning_progress:completed?[{lesson_no:number}]:[],ta_learning_attempts:time?[{id:'attempt',lesson_no:number,mode,correct:attemptCorrect,created_at:time}]:[],ta_lesson_dialogues:[]};
 const db={from(table){let filters=[],limit=Infinity,one=false,insert;
  const query={select(){return query;},eq(k,v){filters.push(r=>r[k]===undefined||r[k]===v);return query;},in(){return query;},gt(){return query;},gte(k,v){filters.push(r=>Date.parse(r[k])>=Date.parse(v));return query;},order(){return query;},limit(n){limit=n;return query;},maybeSingle(){one=true;return query;},insert(value){insert=value;return query;},then(resolve,reject){try{
   if(insert){tables[table]??=[];tables[table].push({...insert,created_at:after});return Promise.resolve({data:null,error:null}).then(resolve,reject);}
   const rows=(tables[table]||[]).filter(r=>filters.every(f=>f(r))).slice(0,limit);
   return Promise.resolve({data:one?rows[0]??null:rows,error:null}).then(resolve,reject);
  }catch(e){return Promise.reject(e).then(resolve,reject);}}};return query;}};
 const env={SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_ROLE_KEY:'service'};
 const context=vm.createContext({Request,Response,URL,Date,Set,Map,JSON,Number,String,Array,Math,RegExp,console,Deno:{env:{get:k=>env[k]},serve:f=>{handler=f;}},__testClient:(_url,key)=>key==='anon'?{auth:{getUser:async token=>({data:{user:token==='test-token'?{id:'qa-user',email_confirmed_at:revision,user_metadata:{}}:null},error:null})}}:db});
 vm.runInContext(support,context);
 const source=guide.replace(/^import[^\n]+\n/gm,'').replace('const cors={','const createClient=globalThis.__testClient;\nconst cors={');
 vm.runInContext(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText,context);
 return {tables,lesson,call:async(payload,token='test-token')=>{const r=await handler(new Request('https://test.invalid/ta-lesson-guide',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({course_slug:'obowiazki-domowe',lesson_no:number,...payload})}));return {status:r.status,body:await r.json()};}};
}
test('current attempt filter handles real timestamp forms, wrong answers and absent dates',()=>{
 const lesson={updated_at:revision};
 assert.equal(isCurrentLessonAttempt({correct:true,created_at:before},lesson),false);
 assert.equal(isCurrentLessonAttempt({correct:true,created_at:after},lesson),true);
 assert.equal(isCurrentLessonAttempt({correct:true,created_at:'2026-12-03 11:00:00+01'},lesson),true);
 for(const created_at of [null,undefined,'','invalid'])assert.equal(isCurrentLessonAttempt({correct:true,created_at},lesson),false);
 assert.equal(isCurrentLessonAttempt({correct:false,created_at:after},lesson),false);
});
// Exercise the actual handler for each required mode. Identity and storage are test doubles.
for(const mode of ['case','construction','keyboard','stage']){
 for(const state of ['obsolete','missing','incorrect','current'])test(mode+' with '+state+' attempt',async()=>{
  const old=state==='obsolete',missing=state==='missing',wrong=state==='incorrect';
  const h=harness({mode,time:missing?null:old?before:after,attemptCorrect:!wrong});
  const r=await h.call({action:'complete',lesson_revision:revision});
  const allowed=!old&&!missing&&!wrong;
  assert.equal(r.status,allowed?200:409);assert.equal(!!r.body.completed,allowed);
  assert.equal(h.tables.ta_learning_progress.length,allowed?1:0);
 });
}
test('historical completed lessons survive revision updates',async()=>{
 const h=harness({time:before,completed:true});
 assert.equal((await h.call({action:'complete',lesson_revision:before})).body.completed,true);
 assert.equal(h.tables.ta_learning_progress.length,1);
});
test('stale answer and completion requests never write results',async()=>{
 const h=harness({time:null});
 for(const action of ['attempt','complete']){
  const r=await h.call({action,mode:'case',selected_index:0,lesson_revision:before});
  assert.equal(r.body.stale,true);assert.equal(h.tables.ta_learning_attempts.length,0);assert.equal(h.tables.ta_learning_progress.length,0);
 }
});
test('server grades a real non-AI checkpoint and rejects invalid scope or choice',async()=>{
 const h=harness({mode:'stage',time:null});
 assert.equal((await h.call({action:'attempt',mode:'stage',selected_index:1,lesson_revision:revision})).body.correct,false);
 assert.equal((await h.call({action:'complete',lesson_revision:revision})).status,409);
 assert.equal((await h.call({action:'attempt',mode:'stage',selected_index:0,lesson_revision:revision})).body.correct,true);
 assert.equal((await h.call({action:'complete',lesson_revision:revision})).body.completed,true);
 assert.equal((await harness({mode:'case'}).call({action:'attempt',mode:'stage',selected_index:0})).status,422);
 assert.equal((await h.call({action:'attempt',mode:'stage',selected_index:9})).status,422);
});
test('authorization and chronological lock are enforced before completion',async()=>{
 assert.equal((await harness().call({action:'complete'},'invalid')).status,401);
 assert.equal((await harness({owned:false}).call({action:'complete'})).status,403);
 const h=harness({number:1});h.tables.ta_lessons.unshift({...h.lesson,lesson_no:0});
 assert.equal((await h.call({action:'complete'})).status,403);
});
