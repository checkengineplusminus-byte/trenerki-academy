import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
const E=engine({population:false});
let bends=0,frames=0,turns=0,worst=0;
for(const path of E.footpaths){
 if(!path.walkerCount)continue;
 const id=path.id+'-walker-0';
 const actor=(p,worldT,d=5)=>E.footpathWalkers({...p,worldT},d).find(q=>q.id===id);
 const start=path.segments[0].A;
 const speed=[0,5,10].map(t=>actor(start,t,path.length+1)).find(p=>p?.walking)?.v;
 assert.ok(speed>0,id);
 // Sample the first outbound trip on the same clock as the cameras.
 const at=(p,metres)=>actor(p,(metres-path.id.length*7)/speed);
 let s=0;
 function check(p,centre,before,after,pivot){
  let prev=at(p,centre-before);
  for(let n=1;n<=Math.round((before+after)*40);n++){
   const q=at(p,centre-before+n/40);
   assert.equal(q?.id,id);
   const step=Math.hypot(q.x-prev.x,q.y-prev.y);
   worst=Math.max(worst,step);
   assert.ok(step<=.025001,id+' moved '+step+' m in one 25 mm step');
   assert.ok(Math.abs(E.ang(q.a-prev.a))<.32,id+' snapped heading');
   assert.ok(E.footpathAt(q.x,q.y),id+' left the pavement');
   assert.ok(q.walkDistance>=prev.walkDistance-1e-6&&q.walkDistance-prev.walkDistance<=.025001);
   assert.equal(q.v,q.walking?speed:0);
   assert.equal(q.backpack,path.kind==='trail');
   assert.equal(q.color,prev.color);
   if(pivot&&!q.walking&&!prev.walking)assert.ok(step<1e-6);
   prev=q;frames++;
  }
 }
 for(const seg of path.segments.slice(0,-1)){
  s+=seg.len;check(seg.B,s,1.35,1.35,false);bends++;
 }
 const end=path.segments.at(-1).B;
 const stopped=at(end,path.length+2);
 assert.ok(stopped&&!stopped.walking);
 check(end,stopped.walkDistance,.25,4.25,true);
 const back=at(end,stopped.walkDistance+4.2);
 assert.ok(back.walking&&Math.cos(back.a-at(end,stopped.walkDistance-.2).a)<-.99);
 turns++;
}
assert.ok(bends>700&&turns>700);
console.log('PASS pedestrian continuity', {bends,turns,frames,worst});
