import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false});
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {citizenMesh,citizenProfile}=new Function('E',slice(' function citizenHash(',' function uniqueCitizens(')+
 slice(' function citizenMesh(',' function citizenProjectedFaces(')+'return {citizenMesh,citizenProfile};')(E);
const gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function palms(p,t){
 const rig={},H=citizenProfile(p).height;
 citizenMesh(p,t,12,null,null,null,1,null,rig);
 return rig.pair.map(([a,tip,knee,shoulder,elbow,wrist])=>{
  assert.ok(Math.abs(gap(shoulder,elbow)-.175*H)<1e-6);
  assert.ok(Math.abs(gap(elbow,wrist)-.148*H)<1e-6);
  return wrist.map((x,i)=>x+(x-elbow[i])*.039/.148);
 });
}
function sample(p,t,scale){
 const colours=new Map();
 citizenMesh(p,t,scale,(x,y,z)=>x-z,(points,c)=>{
  assert.ok(points.every(q=>q.every(Number.isFinite)));
  if(!colours.has(c))colours.set(c,[]);
  colours.get(c).push(...points);
 },c=>c,1);
 return colours;
}
let frames=0;
for(const bags of [[-1],[-1,1]])for(let j=0;j<16;j++){
 const t=j/16,p={id:'shop',role:'adult',x:1,y:2,a:t*6,walking:true,bags,bend:.174,gaitSpeed:1.15,gaitPhase:t};
 const grip=palms(p,t);
 for(const scale of [4,10,21,72]){
  const colors=sample(p,t,scale);
  for(const side of bags){
   const bag=colors.get(side<0?'#be9959':'#779b8a'),hooks=colors.get('#dbcaa3'),hand=grip[side<0?0:1];
   assert.ok(bag?.length&&hooks?.length);
   assert.ok(Math.min(...hooks.map(v=>gap(v,hand)))<.024,'handle must touch hand');
   assert.ok(Math.max(...bag.map(v=>v[2]))<hand[2]-.09,'bag hangs below the hand');
   assert.ok(Math.min(...bag.map(v=>v[2]))>.06);
  }
  frames++;
 }
}
for(let j=0;j<10;j++){
 const p={id:'bench-'+j,role:'woman',seated:true,x:0,y:0,a:.18};
 palms(p,j);
 for(const scale of [4,20,72])assert.ok(sample(p,j,scale).size>3);
}
const r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway);
const g=E.fresh(E.defaultVehicle,false,'city');
Object.assign(g,E.lane(r,1,r.len*.55),{a:r.a,v:10,worldT:100,t:20,roadQuiz:null,traffic:[]});
E.restoreTrailer(g,{});
const pos=E.orientedPoint(g.x,g.y,g.a,E.playerLength(g)/2+.23,.18);
assert.ok(E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,null,{...pos,kind:'pedestrian',id:'qa-patient',a:r.a+1.48,v:1.15,walking:true}));
let count=0,total=0,max=0;
for(let t=0;t<17;t+=.05){
 if(g.accident?.phase==='quiz'&&t>=E.ambulanceTiming.ready+.1)
  for(let i=0;i<3;i++){E.answerAccident(g,g.accident.orders[i].indexOf(0));E.nextAccidentQuestion(g);}
 E.tickAccident(g,.05);if(!g.accident)break;
 for(const p of E.medicalRescue(g).crew){
  const hands=palms(p,t);
  if(p.hold<.98)continue;
  for(const [i,h] of hands.entries()){
   const goal=i?p.right:p.left;
   const target=E.orientedPoint(p.x,p.y,p.a,goal[0],goal[1]);
   const distance=gap([target.x,target.y,p.z+goal[2]],h);
   count++;total+=distance;max=Math.max(max,distance);
  }
 }
}
assert.ok(count>400&&total/count<.002&&max<.055);
console.log('PASS shopping bag frames',frames,'medic grips',count,'mean error in m',total/count,'max',max);
