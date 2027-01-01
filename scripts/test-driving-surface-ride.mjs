// Exercise real map geometry, including a sweep that crosses a rail between frames.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import world from '../public/academy/driving-world-engine.js';
import audio from '../public/academy/driving-audio.js';
import '../public/academy/driving-residents.js';
const E=world({population:false}),hump=E.hazards.find(h=>h.type==='bump'),rail=E.tramCrossings[0];
const car=6,a=hump.r.a;
function sweep(center,speed,dt=.025,index=car,side=0){
 const a=center.r?.a??0,at=s=>E.orientedPoint(center.x,center.y,a,s,side);
 const start=-14*Math.sign(speed),g={...at(start),a,index,v:speed,t:0,weather:{wet:0}};
 const hits=new Set();
 let peak=0,rebound=0,front=0,rear=0,roll=0,upward=0;
 for(let i=0;i<(28/Math.abs(speed)+2)/dt;i++){
  const previous={x:g.x,y:g.y,a};
  g.t+=dt;Object.assign(g,at(start+g.t*speed));
  E.surfaceTick(g,previous,dt,null);
  const b=g.suspension;
  peak=Math.max(peak,b.heave);rebound=Math.min(rebound,b.heave);
  front=Math.max(front,b.pitch);rear=Math.min(rear,b.pitch);
  roll=Math.max(roll,Math.abs(b.roadRoll||0));
  if(b.roadHits)for(const hit of b.roadHits)hits.add(hit);
  if(b.ride)for(const spring of b.ride)upward=Math.max(upward,spring.v);
 }
 assert.ok(!g.suspension.ride&&!g.suspension.roadHits&&Math.abs(g.suspension.heave)<.0001);
 return {peak,rebound,front,rear,roll,upward,hits:[...hits],endSpeed:g.v};
}
const slow=sweep(hump,1.2),fast=sweep(hump,14),tracks=sweep(rail,14);
assert.ok(fast.peak>slow.peak&&fast.upward>slow.upward*3&&fast.rebound<-.01);
assert.ok(fast.endSpeed<14&&fast.endSpeed>13);
assert.ok(tracks.peak>.022&&tracks.peak<fast.peak);
for(const center of [hump,rail]){
 const n=center===rail?8:2,baseline=center===rail?tracks:fast;
 for(const dt of [.0125,.025,.05,.10]){
  const r=sweep(center,14,dt);
  assert.equal(r.hits.length,n);assert.equal(new Set(r.hits.map(h=>h.id)).size,n);
  assert.ok(r.front>.01&&r.rear<-.01&&r.rebound<0);
  assert.ok(Math.abs(r.peak-baseline.peak)<.008);
 }
 for(const index of [1,4,7,14,18]){
  const r=sweep(center,12,.025,index);
  assert.equal(r.hits.length,index===7?n*1.5:n);
  assert.ok(r.peak>.015&&r.peak<.20&&r.front>0&&r.rear<0);
 }
 const reverse=sweep(center,-12);
 assert.equal(reverse.hits.length,n);
 assert.ok(reverse.hits[0].id.endsWith('-0')&&baseline.hits[0].id.endsWith('-1'));
}
assert.ok(sweep(hump,12,.025,car,hump.r.width/2).roll>.025);
assert.equal(sweep(hump,12,.025,car,hump.r.width/2+2).peak,0);
console.log('PASS per-axle contacts, crossing speeds, rebound, reverse, trailer, bike, bus, side clearance and 4 time steps');

const {places}=DrivingDaily.polandSites(E);
E.registerStreetActors(null,null,null,null,null,null,places);
for(const p of places.filter(p=>p.n===144||p.n===145||p.n===268)){
 const site={...E.orientedPoint(p.x,p.y,p.a,0,3.2),r:{a:p.a+Math.PI/2}};
 const through=sweep(site,8,.05);
 assert.equal(through.hits.filter(h=>h.id.includes(p.key)).length,4);
 assert.ok(through.peak>.02);
 const beyond=sweep(site,8,.05,car,p.n===144?13:7);
 assert.ok(!beyond.hits.some(h=>h.id.includes(p.key)));
}
console.log('PASS finite railway crossings, shunting sidings and mine tracks');

// After stopping on the crest, a loaded front axle supports the shell indefinitely.
const v=E.vehicle(car),wheels=E.combinationWheels({x:0,y:0,a:0},v);
const g={...E.orientedPoint(hump.x,hump.y,a,-wheels[2].x),a,index:car,v:0,t:0};
for(let i=0;i<180;i++){g.t+=.025;E.surfaceTick(g,g,.025,null);}
const b=g.suspension;
assert.ok(!b.roadHits&&Math.abs(b.roadLift-E.humpHeight(0)/2)<.0001);
assert.ok(Math.abs(b.roadPitch*(wheels[2].x-wheels[0].x)-E.humpHeight(0))<.0002);
assert.equal(b.roadWheels[0],0);assert.ok(b.roadWheels[2]>.1);
const src=readFileSync(new URL('../public/academy/driving-authored-renderer.js',import.meta.url),'utf8');
const {contactFrame,wheelProjection}=new Function('clamp',src.slice(src.indexOf('function wheelProjection('),src.indexOf('function projection(env,'))+';return {contactFrame,wheelProjection}')((n,l,h)=>Math.max(l,Math.min(n,h)));
const q={matrix:Float32Array.from({length:16},(_,i)=>i%5===0?1:0)};
contactFrame(q,null,b,0);
assert.equal(wheelProjection(q,{wheel:{front:false,side:1}})[14],0);
assert.ok(wheelProjection(q,{wheel:{front:true,side:-1}})[14]>.1);
assert.ok(wheelProjection(q,{})[14]>.05&&wheelProjection(q,{})[2]>.03);
console.log('PASS stationary tyre support, projected body pitch and independent wheel matrices');

const game=E.fresh(car,false,'city');
Object.assign(game,E.orientedPoint(hump.x,hump.y,a,-6,1.8),{a,v:14,worldT:50,t:10,roadQuiz:null,freeDrive:true,traffic:[],emergencyNext:1e10});
let high=0,low=0;
for(let i=0;i<40;i++){
 E.step(game,{},.025,false);
 high=Math.max(high,game.suspension.roadPitch||0);low=Math.min(low,game.suspension.roadPitch||0);
}
assert.ok(high>.035&&low<-.035&&!game.accident&&game.v>9);
console.log('PASS driving through the actual speed hump in a live game step');

const clips=[],node=()=>({connect(){},disconnect(){}});
const ctx={state:'running',currentTime:0,createGain:()=>({...node(),gain:{}}),createBiquadFilter:node,
 createBuffer(c,size,rate){const data=new Float32Array(size);return {rate,data,getChannelData:()=>data};},
 createBufferSource:()=>({...node(),playbackRate:{},start(){clips.push(this.buffer);this.onended?.();}})};
const sound=audio.create(E,ctx);
for(const hit of fast.hits.concat(tracks.hits)){
 const tick={worldT:hit.at,suspension:{roadHits:[hit]}};
 sound.effects(tick,true);sound.effects(tick,true);
 assert.equal(sound.state().lastEffect,hit.rail?'rail':'hump');
}
const muted={worldT:0,suspension:{roadHits:[{at:0,rail:false,strength:1}]}};
sound.effects(muted,false);sound.effects(muted,true);
assert.equal(clips.length,10);assert.equal(new Set(clips).size,2);
for(const c of clips)assert.ok(c.data.every(x=>Number.isFinite(x)&&Math.abs(x)<.8)&&c.data.some(x=>Math.abs(x)>.45));
console.log('PASS cached rubber and steel impact sounds play once per axle and respect mute');
