// Exercise the actual forward and reflected draw calls, without a GPU.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false});
const page=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
function section(a,b){
 const start=page.indexOf(a),end=page.indexOf(b,start+1);
 assert(start>=0&&end>start,a);return page.slice(start,end);
}
const shared=section(' function mirrorActorsKey(',' const mirrorCabins=')+
 section('  function trailerLampActor(','  // A recovery load shares')+
 section(' function uniqueVehicleVisuals(',' function clearInterpolation(');
const helpers=new Function('E',shared+';return {uniqueVehicleVisuals,mirrorActorsKey,mirrorSeesVehicle}')(E);
const actor={id:'motor:crossing',kind:'car',model:'125p',color:'#8e4645',x:21,y:14,a:0};
const live={...actor,x:25},tow={...live,crashed:true,recoveryBody:true};
for(const actors of [[actor],[actor,live],[actor,live,tow]]){
 const rows=helpers.uniqueVehicleVisuals(actors.map(n=>({n,p:n})));
 assert.equal(rows.length,1);
 assert.equal(rows[0].n,actors.at(-1));
 assert.equal(rows[0].n.color,actor.color);
}
const views=new Function('E',shared+`
 const ctx={beginPath(){},moveTo(){},lineTo(){},stroke(){}},P=(x,y)=>[x,y],
 camera={scaleAt:()=>10},view=E.sideMirror({x:0,y:0,a:0},-1,1.85,180,110),
 c={canvas:{width:180,height:110}},g={},shade=x=>x,ambient=1,visualT=0,
 weather={},sunlight={},pressure=2,dpr=1,side=-1,polygon=()=>{},vehicleSurface=()=>224,
 mirrorRecoveryFaces=null,bodyLightField=null,smallCar=()=>false,vehicleMaterials=()=>null,
 beforeStep=null,renderBlend=1,output=[];
 function trainingVehicle(){}
 function classicVehicle(x,y,a,m,L,W,H,paint){output.push({x,y,a,style:m.style,paint});}
 function renderVehicleMesh(env,...args){classicVehicle(...args);}
 `+section('  function articulatedVehicle(','  function trainingVehicle(')+
 section('   function vehicle(n,p,own=false){','   function mirrorActor(')+`
 return function(p,n,v,playerAngle){
   g.trailerState={key:E.trailerGeometry(v).key,angle:playerAngle};
   output.length=0;articulatedVehicle(p.x,p.y,p.a,v,n);
   const main=output.find(o=>o.style==="trailer");
   output.length=0;vehicle(n,p);
   const mirror=output.find(o=>o.style==="trailer");
   return {main,mirror};
 };
`)(E);
let count=0;
for(const [index,v] of E.R.vehicles.entries()){
 if(!v.trailer)continue;
 const cargo=index===E.truckIndex;
 for(const angle of [null,-.6,.4])for(const extra of [{street:true,trainingIndex:index},{learner:0,trainingIndex:index},...(cargo?[{serviceType:'freight',container:23}]:[])]){
  const p={x:-21,y:-4,a:.13},n={...extra,id:'rig',kind:'car',color:'#de4113'};
  if(angle!==null)n.trailerState={key:E.trailerGeometry(v).key,angle};
  const {main,mirror}=views(p,n,v,1.2);
  assert.deepEqual(main,mirror);
  assert.equal(main.a,angle??p.a);
  assert.equal(main.paint,n.container?E.cargoColors[n.container%E.cargoColors.length]:v.type==='agricultural'?'#a89a65':'#a5bbc9');
  count++;
 }
}
const pose={x:0,y:0,a:0},left=E.sideMirror(pose,-1,1.85,180,110);
const truck=E.vehicle(E.truckIndex),n={id:'rig1',kind:'freight',serviceType:'freight',container:2,color:'#de4113'};
const p={x:-2,y:-5,a:0};
const key=helpers.mirrorActorsKey(pose,[{n,p}],1.85);
assert.ok(key.includes(n.id));
assert.notEqual(key,helpers.mirrorActorsKey(pose,[{n:{...n,container:3},p}],1.85));
const parts=E.combinationBodies(p,truck);
for(const part of parts){
 const view={sees:q=>q.part===part.part};
 assert(helpers.mirrorSeesVehicle(view,n,p));
}
assert(helpers.mirrorSeesVehicle(left,n,p));
console.log('PASS both cameras retained trailer angle, paint and ID through',count,'combinations');
