// Regression for the handoff from the street / saddle to an accident and a saved game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const options={population:false},E=worldEngine(options);
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
function section(a,b){
 const i=html.indexOf(a),j=html.indexOf(b,i);
 assert.ok(i>0&&j>i,a);return html.slice(i,j);
}
const createView=new Function('E',
 section(' function citizenHash(',' function uniqueCitizens(')+
 section(' function citizenMesh(',' function citizenProjectedFaces(')+
 section('  function bicycleMotion(',' function previewVehicle(')+
 'return {citizenMesh,citizenProfile,fallActor,fallingPerson,visualCitizen,renderVehicleMesh};');
const view=createView(E);
options.fallActor=view.fallActor;
assert.ok(html.includes('worldEngine({fallActor})'));
assert.ok(html.includes('fallingPerson(v);queue(')&&html.includes('fallingPerson(casualty)'));
const depth=(x,y,z)=>x-y-.3*z,shade=c=>c;
function sample(renderer,p,t=67){
 const colors=new Map();
 let min=Infinity,max=-Infinity;
 renderer.citizenMesh(p,t,17,depth,(points,color)=>{
  let bounds=colors.get(color);
  if(!bounds)colors.set(color,bounds={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});
  for(const q of points){
   assert.ok(q.every(Number.isFinite));
   for(let i=0;i<3;i++){bounds.lo[i]=Math.min(bounds.lo[i],q[i]);bounds.hi[i]=Math.max(bounds.hi[i],q[i]);}
   min=Math.min(min,q[2]);max=Math.max(max,q[2]);
  }
 },shade,1);
 return {min,max,colors};
}
function person(g,t=0){
 const v=g.accident.victim;
 g.accident.arrivalElapsed=v.fallDuration*t;
 return view.fallingPerson(E.fallenRiders(g)[0]);
}
function world(v=10){
 const g=E.fresh(E.R.vehicles.findIndex(v=>v.model==='125p'));
 Object.assign(g,{worldT:67,t:67,v,a:0,traffic:[]});
 return g;
}
const reload=g=>{
 const state=JSON.parse(JSON.stringify(g));
 E.restoreAccidentQuiz(state);
 return state;
};
let poses=0;
// An actual contact contains only a path ID. Its rendered resident can be a
// different age, sex, body type, hairstyle and wardrobe than that path.
for(let i=0;i<8;i++){
 const g=world(3+i*2),a=i*Math.PI/4;
 const p={kind:'pedestrian',id:i===0?0:'sidewalk-'+i,x:g.x+E.playerLength(g)/2+.23,y:g.y+.08,a,v:1.3,walking:true,walkDistance:.21+i*.16};
 const role=['woman','teen','adult','elder','service','child','adult','adult'][i];
 const resident={...p,x:p.x-.06,residentId:'person-'+i,outfitId:'look-'+i,role,backpack:i===0||i===1,reflective:i===4,child:i===5,sex:i<3?'female':'male',outfit:i===6?4:0};
 view.visualCitizen({...resident,a:a-.43,x:p.x-.12},66.93);
 const walk=view.visualCitizen(resident,67),profile=view.citizenProfile(walk),before=sample(view,walk);
 assert.ok(E.startAccident(g,g,()=>.2,null,p));
 const first=person(g);
 for(const key of ['role','residentId','outfitId','outfit','sex','backpack','reflective','child','gaitDistance','gaitSpeed'])assert.equal(first[key],walk[key],key);
 assert.equal(first.originalHeading,walk.a);
 assert.equal(first.id,p.id);assert.equal(first.fallFromX,walk.x);
 assert.ok(E.casualtyUnavailable(g,p.id));
 const after=sample(view,first);
 for(const color of [profile.cloth,profile.shoes,profile.hair]){
  const left=before.colors.get(color),right=after.colors.get(color);
  assert.ok(left&&right,color);
  for(const bound of ['lo','hi'])for(let j=0;j<3;j++)assert.ok(Math.abs(left[bound][j]-right[bound][j])<.009,'no first-frame jump '+color);
 }
 let last=after.max;
 for(const t of [0,.09,.19,.32,.42,.49,.57,.65,.74,.88,1]){
  const actor=person(g,t);
  assert.deepEqual(view.citizenProfile(actor),profile);
  const {colors,min,max}=sample(view,actor);
  assert.ok(min>=.007&&Math.abs(last-max)<.58);
  assert.ok(colors.has(profile.cloth)&&colors.has(profile.shoes));
  if(t===1)assert.ok(min<.03&&max<.76&&max<before.max*.60,'settles on the pavement');
  last=max;poses++;
 }
 const newView=createView(E),loaded=person(reload(g),.37);
 assert.deepEqual(newView.citizenProfile(loaded),profile);
 assert.deepEqual(sample(newView,loaded,1234),sample(view,person(g,.37)));
}
console.log('PASS',poses,'pedestrian poses, 8 bearings, gait, clothes, stance, ground contact and fresh-view save recovery');
for(const cycle of [true,false]){
 const g=world(),actor={id:cycle?'wheel':'tour',kind:cycle?'cycle':'motorcycle',model:cycle?undefined:'wsk',x:g.x+E.playerLength(g)*.5+.35,y:g.y,a:1.48,v:5,progress:1.16};
 const camera={width:720,height:540,tilt:.24,scaleAt:()=>50,depth,eye:{x:g.x-4,y:g.y-5,z:3}};
 const env={ctx:{},P:(x,y,z)=>[x,y-z],recoveryFaces:[],camera,g,ambient:1,shade,polygon:()=>{},weather:{},sunlight:{level:1},visualT:g.worldT,oblique:true,yaw:.31,quality:1};
 const model=cycle?{style:'cycle',color:'#465464'}:E.classicProfile(actor.model);
 view.renderVehicleMesh(env,actor.x,actor.y,actor.a,model,cycle?1.8:2.1,cycle?.65:.8,1.1,'#465464',false,actor);
 assert.ok(E.startAccident(g,g,()=>.2,null,{...actor,kind:cycle?'cyclist':'motorcyclist'}));
 const person0=person(g),helmet=cycle?'#e3b44d':'#e7e5d8',cloth=view.citizenProfile({id:actor.id,role:'adult'}).cloth;
 assert.equal(person0.seatedPose.limbs.length,2);
 assert.ok(env.recoveryFaces.some(f=>f.color===helmet));
 for(const t of [0,.17,.35,.57,.81,1]){
  const p=person(g,t),shot=sample(view,p);
  assert.ok(shot.colors.has(helmet)&&shot.colors.has(cloth));
  if(t===1)assert.ok(shot.max<.75&&shot.min<.03);
  assert.deepEqual(sample(createView(E),person(reload(g),t)),shot);
 }
 g.accident.victim.seatedPose={limbs:[]};
 assert.equal(reload(g).accident.victim.seatedPose,undefined);
}
console.log('PASS bicycle and motorcycle rig, clothes and helmet through release, ground contact and save recovery');
