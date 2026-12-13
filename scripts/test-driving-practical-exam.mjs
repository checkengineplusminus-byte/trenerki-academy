import assert from 'node:assert/strict';
import worldEngine from '../public/academy/driving-world-engine.js';
import routes from '../public/academy/driving-practical-routes.js';
import exam from '../public/academy/driving-practical-exam.js';
const E=worldEngine({population:false}),counts=exam.validateBank(E,routes);
assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),120);
for(const [cat,min] of Object.entries(exam.MINUTES)){
 const pool=routes.routes.filter(r=>r.category===cat);
 for(let a=0;a<pool.length;++a){
 const s=exam.create(E,routes,cat,1000,()=>(a+.5)/pool.length);
 assert.equal(s.routeId,pool[a].id);
 const v=E.vehicle(s.vehicleIndex), yard=E.practicePadFor(s.vehicleIndex);
 const possible=yard.exercises.filter(x=>!x.types||x.types.includes(v.type)).map(x=>x.id);
 for (const t of s.yardTasks)assert.ok(possible.includes(t),'unavailable exercise '+cat+' '+t);
 
 assert.equal(s.phase,'technical');assert.equal(exam.credential(s),null);
 for(let i=0;i<2;i++){const q=exam.currentQuestion(s),[x,y,w,h]=q.rect;assert.ok(exam.technicalTap(s,x+w/2,y+h/2,2000+i).ok);}
 assert.equal(s.phase,'readiness');assert.equal(exam.confirmReadiness(s,[]),false);assert.ok(exam.confirmReadiness(s,exam.readinessItems(cat).map((_,i)=>i)));
 const p=E.practicePadFor(s.vehicleIndex),g={x:p.cx,y:p.y+9,practice:{completed:s.yardTasks.slice(0,-1)}};assert.equal(exam.yardProgress(s,g,E),false);g.practice.completed=s.yardTasks;assert.ok(exam.yardProgress(s,g,E));
 const route=routes.routes.find(r=>r.id===s.routeId);assert.equal(route.minRoadSeconds,min*60);
 let now=3000;for(const [i,[id,dir,start,end]] of route.legs.entries()){
  const r=E.roads[id];for(let d=start;d<end;d+=3){now+=100;exam.roadProgress(s,route,{r,dir,u:dir===1?d:r.len-d},E,now);}
  now+=100;exam.roadProgress(s,route,{r,dir,u:dir===1?end:r.len-end},E,now);
 }
 assert.equal(s.cursor,route.legs.length-1);assert.ok(s.meters>=route.meters-1);
 if(s.phase==='road'){const [id,dir,start,end]=route.legs.at(-1),r=E.roads[id];exam.roadProgress(s,route,{r,dir,u:dir===1?end:r.len-end},E,now+100,true,0);}
 assert.equal(s.phase,'review');assert.equal(s.timeMet,false,'fast sampled journey cannot qualify by waiting at the yard');assert.equal(exam.credential(s),null,'a draft cannot issue credentials');
 }
 const wrong=exam.create(E,routes,cat,1000);exam.technicalTap(wrong,0,0,1500);exam.technicalTap(wrong,0,0,1600);assert.equal(wrong.phase,'failed');
 const expired=exam.create(E,routes,cat,1000);exam.technicalClock(expired,301000);assert.equal(expired.phase,'failed');
 const critical=exam.create(E,routes,cat,1000);critical.phase='road';exam.fault(critical,'collision','Kolizja',true);assert.equal(critical.phase,'failed');
}
console.log('PASS fixed 120 connected routes, technical time and tap checks, staged progression, route sequence and draft award gate',counts);
