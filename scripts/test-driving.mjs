// Run: node scripts/test-driving.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
const html=readFileSync(new URL('../public/academy/driving.html',import.meta.url),'utf8');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new Script(source);
const end=source.indexOf('\n(function browser');
assert.ok(end>0);
const E=runInNewContext(source.slice(0,end)+'\nmakeEngine()');
const cross=(i,setup)=>{const g=E.fresh(i);Object.assign(g,{y:436,v:80},setup);E.step(g,{gas:true},.05);return g;};
assert.ok(cross(0,{}).flags.stop);
assert.ok(!cross(0,{stopped:true}).flags.stop);
for(const [t,bad] of [[2,true],[8.2,true],[10,false]])assert.equal(!!cross(1,{t}).flags.light,bad);
assert.ok(!cross(1,{t:25,prevLight:'yellow',yellowOK:true}).flags.light);
assert.ok(cross(1,{t:25,prevLight:'yellow',yellowOK:false}).flags.light);
assert.ok(cross(2,{t:2,actorTime:0,actorStartX:559}).flags.ped);
assert.ok(!cross(2,{t:6,actorTime:0,actorStartX:559}).flags.ped);
assert.ok(!cross(3,{t:2,actorTime:0}).flags.priority);
for(const [t,bad] of [[1.7,true],[7,false]]){
 const g=E.fresh(3);Object.assign(g,{y:338,v:80,t,actorTime:0,actorStartX:665,entered:true});E.step(g,{gas:true},.05);assert.equal(!!g.flags.priority,bad);
}
{
 const g=E.fresh(5);g.v=140;for(let i=0;i<100;i++)E.step(g,{gas:true},.05);assert.equal(g.events.filter(x=>x.key==='speed').length,1);
}
{
 const g=E.fresh(0);g.x=475;g.v=50;for(let i=0;i<14;i++)E.step(g,{gas:true},.05);assert.ok(g.flags.wronglane);
}
for(const signaled of [false,true]){
 const g=E.fresh(4);Object.assign(g,{x:520,y:350,a:-.95,v:80,t:3,indicator:signaled?1:0,signalAt:signaled?1:null});E.step(g,{right:true},.05);assert.equal(!!g.flags.indicator,!signaled);
}
{
 const g=E.fresh(0);g.entered=true;g.critical=true;E.finish(g);assert.ok(!g.pass);
}
assert.ok(E.fresh(2).actor.active);
assert.ok(E.fresh(3).actor.active);
assert.ok(E.S.every((_,i)=>E.fresh(i).traffic.length===3));
{
 const g=E.fresh(4);E.step(g,{gas:true},.05);const v=g.v;E.signal(g,1);E.step(g,{gas:true},.05);assert.ok(g.v>v&&E.blink(g));E.step(g,{},.05);assert.ok(g.braking);
}
for(let i=0;i<E.S.length;i++){
 const g=E.fresh(i);let mode=0;
 for(let n=0;n<3600&&!g.done;n++){
  const k={};let target=i===4?60:i===2||i===5?82:105;const d=E.front(g).y-E.line;
  if(i===0&&!g.entered&&mode===0){if(g.stopped)mode=1;else if(d<25)target=0;else if(d<135)target=40;}
  if(i===1&&!g.entered&&E.light(g.t)!=='green'){if(d<25)target=0;else if(d<135)target=40;}
  if(i===2&&g.actorTime!==null&&g.actor.x>435&&d<80)target=0;
  if((i===3||i===0)&&g.actorTime!==null&&g.actor.x>450&&g.y<465)target=0;
  if(g.v>target+(target===0?0:2))k.brake=true;else if(g.v<target-2)k.gas=true;
  if(i===4){if(g.y<560&&g.indicator!==1&&g.a<-.035)E.signal(g,1);if((g.y<382||g.a>-1.56)&&g.a<-.035)k.right=true;if(g.a>=-.035&&g.indicator===1)E.signal(g,1);}
  E.step(g,k,.025);
 }
 assert.ok(g.done&&g.pass&&g.score===100,E.S[i].id+' failed: '+JSON.stringify(g.events));
 console.log(E.S[i].name+': '+g.score+'/100');
}
console.log('Driving Academy: regression checks and six complete drives passed.');

// Separate control modes: keyboard coasts, touch automatically brakes.
{
 const g=E.fresh(0);g.mode='keyboard';g.v=100;E.step(g,{},.05);
 assert.ok(Math.abs(g.v-99.55)<1e-8&&!g.braking);
 E.step(g,{gas:true,brake:true},.05);assert.ok(g.braking&&g.v<97);
}
{
 const g=E.fresh(0);g.mode='touch';g.v=100;E.step(g,{},.05);
 assert.ok(Math.abs(g.v-97.9)<1e-8&&g.braking);
}
{
 const g=E.fresh(4);g.mode='keyboard';E.step(g,{gas:true},.05);const v=g.v;
 E.signal(g,1);E.step(g,{gas:true,right:true},.05);
 assert.ok(g.v>v&&g.indicator===1&&E.blink(g));
}
