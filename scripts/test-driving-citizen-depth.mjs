// Render real foreground traffic masks and moving pedestrians through the
// software depth pass, including the oblique and mirror projection paths.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../public/academy/driving-'+file,import.meta.url),'utf8');
const E=new Function(read('world-engine.js')+';return worldEngine({population:false})')();
const html=read('world.html');
function part(from,to){
 const i=html.indexOf(from),j=html.indexOf(to,i);
 assert(i>=0&&j>i,from);
 return html.slice(i,j);
}
const {citizenMesh,citizenProfile,citizenOccluderFaces,citizenProjectedFaces,citizenRaster}=new Function('E',
 part(' function citizenHash(',' function uniqueCitizens(')+part(' function citizenMesh(',' function estateBenchMesh(')+
 ';return {citizenMesh,citizenProfile,citizenOccluderFaces,citizenProjectedFaces,citizenRaster};')(E);
const W=200,H=200,shade=c=>c;
const pixels=new Uint8ClampedArray(W*H*4),zbuf=new Float32Array(W*H);
let masks=0;
for(const direction of [1,-1]){
 const view={eye:{x:0,y:0,z:.96},near:.35,viewDepth:x=>x,
  project:(x,y,z)=>[100+direction*y*178/x,100+(.96-z)*178/x]};
 for(const x of [3.85,10,28,40])for(const a of [0,.8,1.6,2.4]){
  const person={id:'street',x,y:0,a,walking:true,walkDistance:x*.13,v:1.1,backpack:true};
  const actor=[];
  citizenMesh(person,1.3,178/x,view.viewDepth,(points,color)=>actor.push({points,color}),shade,1);
  const visible=obstacles=>{
   const before=[],faces=citizenOccluderFaces(person,obstacles,view,new WeakMap(),before);
   assert.deepEqual(before,citizenProjectedFaces(faces,view));
   citizenRaster([...before,...citizenProjectedFaces(actor,view)],{x:0,y:0,w:W,h:H},W,H,pixels,zbuf);
   let n=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i])n++;
   return n;
  };
  const bus={x:2,y:0,width:2.42,length:10,height:3.11,a:Math.PI/2,kind:'bus',occluderKind:'vehicle'};
  const clear=visible([]);
  assert(clear>0);
  assert.equal(visible([bus]),0,'a distant actor must not show through the bus');
  assert.equal(visible([{...bus,x:x+2}]),clear,'a bus behind the actor cannot erase the actor');
  assert.equal(visible([{...bus,occluderKind:'building'}]),0,'wall must block the line of sight');
  const deck=visible([{...bus,kind:'tow',height:2.4}]);
  const car=visible([{...bus,kind:'motorcar',height:1.5,length:4.38,width:1.8}]);
  assert(deck>car,'an empty tow deck must remain open above its platform');
  masks+=5;
 }
}
console.log('PASS',masks,'person / wall / car / bus / flatbed depth comparisons');
const shadow=new Function('citizenMesh','ctx','camera','appendPolygon','nearestShadowLamps','projectedLightFootprint',
 'const pressure=0,visualT=12,shadowLength=1.22,sunX=.7,sunY=.7,direct=.84,night=.16,nearbyLights=[{hx:-3,hy:1,height:7}];'+
 part('  function pedestrianShade(','  // Ground-only shadow pass')+';return pedestrianShade;');
let poses=0;
for(let i=0;i<64;i++){
 const p={id:'ped-'+i,x:.8,y:2,a:i*.5,walking:true,gaitSpeed:1.25,gaitPhase:i*.117,backpack:i%3===0,reflective:i%4===0,child:i%5===0};
 p.height=citizenProfile(p).height;
 const paths=[],fills=[],ctx={beginPath(){},fill(){fills.push(this.fillStyle)}};
 const draw=shadow(citizenMesh,ctx,{groundPolygon:q=>q},q=>paths.push(q),lights=>lights,()=>({alpha:.1}));
 draw(p,5);
 assert(paths.length>=36&&paths.every(q=>q.every(([x,y,z])=>Number.isFinite(x+y+z)&&z<.02)));
 assert(fills.length>=6&&fills.every(c=>!c.includes('NaN')));
 const prior=JSON.stringify(paths);paths.length=0;
 draw({...p,gaitPhase:p.gaitPhase+.19},5);
 assert.notEqual(JSON.stringify(paths),prior,'shadow follows changes of stride');
 poses++;
}
console.log('PASS',poses,'animated contact shadows and directional silhouettes');
