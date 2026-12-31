// Gait, hazard continuity, lane choice and medical removal in the actual world.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const options={population:false,panelEstates:false},E=worldEngine(options);
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {citizenMesh,citizenProfile,visualCitizen,fallActor}=new Function('E',
 part(' function citizenHash(',' function uniqueCitizens(')+part(' function citizenMesh(',' function citizenProjectedFaces(')+
 'return {citizenMesh,citizenProfile,visualCitizen,fallActor};')(E);
options.fallActor=fallActor;
assert.equal(E.staggerRoutes.length,50);
assert.equal(new Set(E.staggerRoutes.map(q=>q.id)).size,50);
assert.equal(new Set(E.staggerRoutes.map(q=>q.road)).size,50);
for(const town of E.towns)assert.ok(E.staggerRoutes.filter(q=>q.town===town.id).length>=4,town.name);
let sample;
for(const route of E.staggerRoutes){
 const r=E.roads[route.road],f=E.roadsideProfile(r);
 assert.ok(f.sidewalk&&!f.cycle&&!f.village);
 const first=E.staggerPose(route,0);
 assert.equal(citizenProfile(first).role,'adult');
 assert.ok(E.walkersNear({...first,worldT:0},6).some(p=>p.id===route.id));
 let prev=first,incursion=false,clear=false,min=0,max=0;
 for(let t=.2;t<380;t+=.2){
  const p=E.staggerPose(route,t);
  assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y)<.46,'discontinuous walk '+route.id);
  assert.ok(Math.abs(E.ang(p.a-prev.a))<.96,'discontinuous turn '+route.id);
  assert.ok(p.d>f.start&&p.d<f.end&&p.side*route.edge>0,route.id);
  assert.ok(Math.abs(E.projection(r,p.x,p.y).side-p.side)<.001);
  min=Math.min(min,p.wobble);max=Math.max(max,p.wobble);
  const at=route.edge===1?p.d:r.len-p.d;
  if(at>18&&Math.abs(p.side)<r.width/4+1.1&&!incursion){
   assert.ok(Number.isFinite(E.pedestrianYield(r,route.edge,at-14,4,[p]).cap));
   assert.equal(E.pedestrianYield(r,-route.edge,r.len-at-14,4,[p]).cap,Infinity);
   sample??={p,t};
   incursion=true;
  }
  if(Math.abs(p.side)>r.width/2+.3&&!clear){
   assert.equal(E.pedestrianYield(r,route.edge,at-14,4,[p]).cap,Infinity);
   clear=true;
  }
  prev=p;
 }
 assert.ok(incursion&&clear&&min<-.65&&max>.65,'both sidewalk and street '+route.id);
}
console.log('PASS 50 adult pedestrians across 12 towns, continuous turns, shoulder and lane-specific braking.');
{
 const {p,t}=sample,index=E.R.vehicles.findIndex(v=>v.model==="125p"),g=Object.assign(E.fresh(index),{t,worldT:t,x:p.x,y:p.y,a:p.a,traffic:[],v:6});
 const victim=E.playerContacts(g,[]).find(o=>o.victim?.id===p.id)?.victim;
 assert.ok(victim);
 const shown=visualCitizen(p,t);
 assert.ok(E.startAccident(g,g,()=>.2,null,victim));
 assert.equal(g.accident.victim.gaitPhase,shown.gaitPhase);
 assert.equal(g.accident.victim.wobble,p.wobble);
 assert.equal(E.staggerNear(g,110).length,0);
 g.accident.phase='departure';
 E.tickAccident(g,90);
 assert.ok(g.medicalRemoved.some(s=>s.id===p.id&&s.until>t+600));
 const resumed=Object.assign(E.fresh(index),{x:p.x,y:p.y,worldT:t+600});
 E.restoreParkedDamage(resumed,JSON.parse(JSON.stringify(g)));
 assert.equal(E.staggerNear(resumed,200).length,0);
 resumed.worldT=g.medicalRemoved.find(s=>s.id===p.id).until+1;
 assert.equal(E.staggerNear(resumed,200)[0].id,p.id);
}
console.log('PASS pedestrian contact, pose continuity and ambulance removal across reload.');
function mesh(p,t,scale){
 const profile=citizenProfile(p),feet=[],body=[],hands=[];
 citizenMesh(p,t,scale,(x,y,z)=>z,(ps,col)=>{
  for(const q of ps){
   assert.ok(q.every(Number.isFinite)&&q[2]>=-.05);
   if(q[2]<.008)feet.push(q);
   if(q[2]>profile.height*.85)body.push(q);
   if(col===profile.skin&&q[2]<profile.height*.7)hands.push(q);
  }
 },c=>c,1);
 const bounds=points=>[0,1,2].flatMap(axis=>[Math.min(...points.map(q=>q[axis])),Math.max(...points.map(q=>q[axis]))]);
 assert.ok(feet.length&&body.length);
 return {feet:bounds(feet),body:bounds(body),hands:bounds(hands)};
}
for(const p of [{id:'player-avatar',player:true,outfit:0},{id:'adult',role:'adult'},{id:'elder',role:'elder'}]){
 Object.assign(p,{x:0,y:0,a:0,v:0,walking:false});
 for(const scale of [5,46]){
  const poses=[0,1,2,3,4].map(t=>mesh(p,t,scale));
  const span=(part,i)=>Math.max(...poses.map(q=>q[part][i]))-Math.min(...poses.map(q=>q[part][i]));
  assert.ok(span('feet',0)<.001&&span('feet',2)<.001,'shoes planted');
  assert.ok(span('body',3)>.012&&span('body',5)>.005,'weight shift and breathing');
  assert.ok(span('hands',0)>.012,'relaxed arms');
 }
}
let last=visualCitizen({id:'runner',x:0,y:0,a:0,walking:true,v:1.2,walkDistance:5555},0);
for(let i=1;i<=100;i++){
 const v=i<=45?1.2:3;
 const next=visualCitizen({...last,v,x:last.x+v*.02},i*.02);
 assert.ok(next.gaitPhase>last.gaitPhase&&next.gaitPhase<last.gaitPhase+.07,'smooth acceleration');
 last=next;
}
console.log('PASS planted feet, independent shoulders and breath, stable walking-to-running cycle.');
