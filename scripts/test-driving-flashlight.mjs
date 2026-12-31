// Exercise the actual pedestrian mesh and lighting pass without needing a GPU.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../public/academy/'+name,import.meta.url),'utf8');
const html=read('driving-world.html');
const E=new Function(read('driving-world-engine.js')+'\nreturn worldEngine({population:false});')();
function part(from,to){
 const start=html.indexOf(from),end=html.indexOf(to,start+1);
 assert.ok(start>=0&&end>start,from);
 return html.slice(start,end);
}
const {walkingFlashlight,citizenMesh}=new Function('E',
 part(' function citizenHash(',' function uniqueCitizens(')+
 part(' function citizenMesh(',' function citizenProjectedFaces(')+
 'return {walkingFlashlight,citizenMesh};')(E);
const avatar={id:'player-avatar',player:true,x:20,y:30,a:0,z:0};
assert.equal(walkingFlashlight(avatar,false,[]),null);
assert.equal(walkingFlashlight({...avatar,player:false},true,[]),null);
assert.equal(walkingFlashlight(null,true,[]),null);
for(let i=0;i<64;i++){
 const a=i*Math.PI/32,p={...avatar,a,walking:i>0,gaitDistance:i*.08,gaitSpeed:i?1.5:0};
 const light=walkingFlashlight(p,true,[]),{x,y,z,f,s,reach}=light;
 assert.ok(f*Math.cos(a)+s*Math.sin(a)>.98,'aim follows the walker');
 assert.ok((y-p.y)*Math.cos(a)-(x-p.x)*Math.sin(a)>.25,'right hand');
 assert.ok(z>1&&z<1.4&&reach>5&&reach<11);
 const wall={x:x+f*4,y:y+s*4,a:Math.atan2(s,f),length:2,width:3,height:2};
 assert.ok(Math.abs(walkingFlashlight(p,true,[wall]).reach-3)<1e-6);
 assert.equal(walkingFlashlight(p,true,[{...wall,x:x-f*2,y:y-s*2}]).reach,reach);
 // Test the centre of the rendered lens cap, not just the grip coordinates.
 const lens=[];
 citizenMesh({...p,flashlight:light},1,[8,35,100][i%3],(x,y,z)=>z,
  (points,color)=>{if(color==='#fff6cf')lens.push(points);},c=>c,.48);
 assert.ok(lens.some(points=>[x,y,z].every((v,j)=>
  Math.abs(points.reduce((sum,q)=>sum+q[j],0)/points.length-v)<1e-6)),'beam originates at the visible lens');
}
const pass=new Function('E','life','sunlight','weather','ctx','glow','walkingFlashlight',`
 const inspection=null,g={index:E.defaultVehicle},pose={x:20,y:30,a:0,player:true},vehiclePose=pose;
 const visibleFurniture=()=>({lamps:[]}),prepareWalker=p=>p,sight=100,visualTraffic=[];
 const w=1280,h=800,dpr=1,frameCanvas={width:w,height:h},P=(x,y,z=0)=>[100+y,200-x-z];
 const camera={x:20,y:30,horizon:100,scaleAt:()=>55,near:1,viewDepth:()=>10};
 const lightTexture=()=>({width:160,height:96});
 let bodyLightField;
 const visualT=1,carLightField=(g,pose,actors,bodies,beam)=>({beam});
 `+part('  const night=1-sunlight.level,beamStrength=', '  if(g.turnHelp!==false)')+
 'return {playerBeam,torch,bodyLightField};');
for(const foot of [true,false])for(const night of [true,false])for(const rain of [0,1]){
 let headlights=0,glows=0;
 const ctx={save(){},restore(){},fillRect(){},drawImage(){headlights++;},transform(...args){assert.ok(args.every(Number.isFinite));}};
 const result=pass({...E,pedestrianSceneBodies:()=>[]},{foot:()=>foot},{level:night?0:1,night},{rain,mist:0},ctx,()=>glows++,walkingFlashlight);
 assert.equal(result.bodyLightField.beam,!foot);
 assert.equal(!!result.torch,foot&&night);
 assert.equal(glows>0,foot&&night);
 assert.equal(headlights,Number(!foot&&(night||rain>0)));
}
console.log('PASS 64 flashlight orientations, gait, lens and occlusion, walking and driving by night, day and rain.');
