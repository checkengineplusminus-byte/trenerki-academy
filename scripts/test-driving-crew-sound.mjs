// Drive the actual ambulance animation at different frame rates and capture
// commands at the sound mixer boundary. No wall-clock sleeps or audio device.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false,panelEstates:false}),T=E.ambulanceTiming;
const src=readFileSync(new URL('../public/academy/driving-audio.js',import.meta.url),'utf8');
const start=src.indexOf('  let rescueTrack='),end=src.indexOf('  function scene(',start);
assert.ok(start>=0&&end>start);
const effects=new Function('E','fx','clamp',src.slice(start,end)+'\nreturn {rescueEffects,clearRescueEffects};');
const road=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway);
function collision(speed){
 const g=E.fresh(E.defaultVehicle,false,'city');
 Object.assign(g,E.lane(road,1,road.len*.55),{a:road.a,v:speed,worldT:100,t:20,roadQuiz:null,traffic:[]});
 E.restoreTrailer(g,{});
 const p=E.orientedPoint(g.x,g.y,g.a,Math.sign(speed)*(E.playerLength(g)/2+.23),.18);
 const victim={...p,kind:'pedestrian',id:'crew-sound',a:road.a+1.48,v:1.15,walking:true,outfit:4};
 assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,null,victim));
 return g;
}
for(const speed of [-5,10])for(const fps of [5,10,20,30,60,120]){
 const log=[],g=collision(speed);
 const {rescueEffects,clearRescueEffects}=effects(E,(...args)=>log.push(args),(v,a,b)=>Math.max(a,Math.min(v,b)));
 let frame=0;
 function advance(seconds){
  for(let j=0;j<Math.ceil(seconds*fps);j++){
   E.tickAccident(g,1/fps);
   rescueEffects(g,++frame/fps);
  }
 }
 advance(T.ready+.2);
 const before=log.length;
 advance(3);
 assert.equal(log.length,before,'no repeating sounds while answering questions');
 for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 assert.equal(g.accident.phase,'departure');
 advance(T.end+.2);
 assert.equal(g.accident,null);
 for(const [name,n] of Object.entries({latch:3,close:1,clink:3,slide:2,lift:2})){
  assert.equal(log.filter(([event])=>event===name).length,n,name+' at '+fps+' fps');
 }
 for(const [name,pause] of [['roll',.28],['step',.19]]){
  const events=log.filter(([event])=>event===name);
  assert.ok(events.length>1);
  for(let i=1;i<events.length;i++)assert.ok(events[i][1]-events[i-1][1]>=pause-1e-6);
 }
 assert.ok(log.every(([,t,level,rate,pan])=>[t,level,rate,pan].every(Number.isFinite)&&level>0&&Math.abs(pan)<=1));
 const count=log.length,restored=collision(speed);
 Object.assign(restored.accident,{arrivalElapsed:T.ready,phase:'departure',elapsed:T.loaded-.02});
 rescueEffects(restored,frame/fps);
 clearRescueEffects();
 rescueEffects(restored,frame/fps+.1);
 assert.equal(log.length,count,'restore and unmute cannot replay loading or arrival');
}
console.log('PASS ambulance sound cues with forward and reverse impacts, 5–120 fps, wait, reload and unmute.');
