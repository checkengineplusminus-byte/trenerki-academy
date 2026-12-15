import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessonAllowed} from '../src/norway/sequentialAccess.mjs';
const courses=['SJA','lift','verneombud','stillas','fallsikring','HMS','HMS-ledere','internkontroll'];
for(const course of courses)test(course+' sequential navigation',()=>{
 const ends=course==='SJA'?[3,5,8,11,15,20,25,30]:[3,6,10,14,18,22,26,30];
 const lessons=Array.from({length:30},(_,i)=>({n:i+1,stage:ends.findIndex(n=>i<n)+1}));
 assert(!lessonAllowed(null,lessons[0]));
 for(let n=1;n<=30;n++){
  let state={kind:'lesson',number:n,stage:lessons[n-1].stage};
  for(const lesson of lessons)assert.equal(lessonAllowed(state,lesson),lesson.n<=n);
  if(ends.includes(n))for(const lesson of lessons)assert.equal(lessonAllowed({kind:'checkpoint',stage:state.stage},lesson),lesson.n<=n);
 }
 assert(lessons.every(l=>lessonAllowed({kind:'exam'},l)));
 assert(!lessonAllowed({kind:'exam'},{...lessons[0],locked:true}));
});
