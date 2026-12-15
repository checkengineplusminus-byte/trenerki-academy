import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessonAllowed} from '../src/norway/sequentialAccess.mjs';
import {readFileSync} from 'node:fs';
const programmes=JSON.parse(readFileSync(new URL('../content/norway-public-programmes.json',import.meta.url),'utf8'));
assert.equal(programmes.length,24);
assert.equal(new Set(programmes.map(p=>p.slug)).size,8);
for(const {slug,locale,lessons:units} of programmes)test(slug+' '+locale+' sequential navigation',()=>{
 const lessons=units.map(([stage],i)=>({n:i+1,stage}));
 const ends=lessons.filter((l,i)=>l.stage!==lessons[i+1]?.stage).map(l=>l.n);
 assert.equal(lessons.length,30);
 assert.deepEqual(ends.map(n=>lessons[n-1].stage),[1,2,3,4,5,6,7,8]);
 assert(!lessonAllowed(null,lessons[0]));
 for(let n=1;n<=30;n++){
  let state={kind:'lesson',number:n,stage:lessons[n-1].stage};
  for(const lesson of lessons)assert.equal(lessonAllowed(state,lesson),lesson.n<=n);
  if(ends.includes(n))for(const lesson of lessons)assert.equal(lessonAllowed({kind:'checkpoint',stage:state.stage},lesson),lesson.n<=n);
 }
 assert(lessons.every(l=>lessonAllowed({kind:'exam'},l)));
 assert(!lessonAllowed({kind:'exam'},{...lessons[0],locked:true}));
});
