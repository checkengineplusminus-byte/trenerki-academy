// Isolated prototype: render a real local glTF mesh with a GPU depth buffer,
 // using the exact Canvas camera projection rather than an angle sprite.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const pilot={state:'loading',draws:{main:0,garage:0,mirror:0},error:null};
window.DrivingRealMeshPilot=pilot;
const canvas=document.createElement('canvas');
let renderer,scene,asset,sourceBox,materials=[],hemisphere,key,fill,camera;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

async function init(){
 const url=new URL('./assets/driving-models/manifest.json',import.meta.url);
 const response=await fetch(url);
 if(!response.ok)throw Error('Pilot model manifest unavailable: '+response.status);
 const manifest=await response.json();
 if(manifest.license!=='CC0-1.0'||manifest.model!=='generic-sedan'||manifest.file!=='sedan.glb')throw Error('Unapproved model manifest');
 const data=await new GLTFLoader().loadAsync(new URL(manifest.file,url).href);
 scene=new THREE.Scene();
 renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(1);renderer.setSize(384,384,false);
 renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.3;
 hemisphere=new THREE.HemisphereLight(0xe5efff,0x535759,2.0);
 hemisphere.position.set(0,0,1);
 key=new THREE.DirectionalLight(0xffffff,3.1);key.position.set(3,-4,6);
 fill=new THREE.DirectionalLight(0xc5d8ef,1.15);fill.position.set(-4,3,2);
 scene.add(hemisphere,key,fill);
 const oriented=new THREE.Group();
 data.scene.updateMatrixWorld(true);
 const size=new THREE.Box3().setFromObject(data.scene).getSize(new THREE.Vector3());
 // glTF is Y-up; adapt the longer horizontal axis to the game's X-forward.
 // Its sign remains a visual acceptance item (not inferable from dimensions).
 const basis=size.x>size.z?
  new THREE.Matrix4().set(1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1):
  new THREE.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1);
 oriented.applyMatrix4(basis);oriented.add(data.scene);
 oriented.updateMatrixWorld(true);
 sourceBox=new THREE.Box3().setFromObject(oriented);
 const extent=sourceBox.getSize(new THREE.Vector3());
 if(![extent.x,extent.y,extent.z].every(v=>Number.isFinite(v)&&v>0.05))throw Error('Invalid mesh bounding box');
 asset=new THREE.Group();asset.add(oriented);scene.add(asset);
 const seen=new Set();
 asset.traverse(obj=>{
  if(!obj.isMesh)return;obj.frustumCulled=false;
  for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]){
   if(!mat||seen.has(mat))continue;seen.add(mat);
   materials.push({mat,name:(obj.name+' '+mat.name).toLowerCase(),color:mat.color?.clone(),emissive:mat.emissive?.clone(),intensity:mat.emissiveIntensity});
  }
 });
 camera=new THREE.Camera();
 camera.matrixAutoUpdate=false;camera.matrix.identity();camera.matrixWorld.identity();camera.matrixWorldInverse.identity();
 pilot.meta={...manifest,bounds:extent.toArray(),materials:materials.map(m=>m.name)};
 pilot.state='ready';
}

pilot.draw=function(env,x,y,a,m,L,W,H,col,player,actor){
 if(pilot.state!=='ready'||m?.id||m?.style!=='sedan'||!m.modern||!env.oblique||!env.ctx?.drawImage)return false;
 if(!env.preview&&!env.camera.viewDepth)return false;
 const ca=Math.cos(a),sa=Math.sin(a);
 const world=q=>[x+q[0]*ca-q[1]*sa,y+q[0]*sa+q[1]*ca,q[2]];
 const point=q=>env.P(...world(q));
 const depth=q=>env.preview?1:env.camera.viewDepth(...world(q));
 const corners=[];
 for(const u of [-L/2,L/2])for(const v of [-W/2,W/2])for(const z of [0,H])corners.push([u,v,z]);
 const ps=corners.map(point),ds=corners.map(depth);
 if(ps.some(p=>!p||!p.every(Number.isFinite))||ds.some(d=>!Number.isFinite(d)||d<=0.01))return false;
 if(!env.preview&&Math.min(...ds)<(env.camera.near||.35)*1.04)return false;
 const x0=Math.floor(Math.min(...ps.map(p=>p[0])))-3,y0=Math.floor(Math.min(...ps.map(p=>p[1])))-3;
 const width=Math.ceil(Math.max(...ps.map(p=>p[0])))-x0+3,height=Math.ceil(Math.max(...ps.map(p=>p[1])))-y0+3;
 if(width<12||height<6||width>1500||height>1500)return false;
 const viewportW=env.camera.width||env.ctx.canvas.width,viewportH=env.camera.height||env.ctx.canvas.height;
 if(x0>=viewportW||y0>=viewportH||x0+width<0||y0+height<0)return false;
 try{
  // Reconstruct the homogeneous projection from four points. The pinhole and
  // mirror cameras both have linear homogeneous screen/depth coordinates.
  const orthoDepth=q=>q[0]*Math.cos(env.yaw-a)+q[1]*Math.sin(env.yaw-a)-q[2]*(env.camera.tilt||.3);
  const min=Math.min(...(env.preview?corners.map(orthoDepth):ds));
  const max=Math.max(...(env.preview?corners.map(orthoDepth):ds));
  const near=Math.max(.001,min*.6),far=Math.max(near+.1,max*1.4);
  function clip(q){
   const p=point(q),d=depth(q);
   if(!p||!p.every(Number.isFinite)||!Number.isFinite(d))throw Error('Invalid camera sample');
   const z=env.preview?2*(orthoDepth(q)-min+.1)/(max-min+.2)-1:
    ((far+near)*d-2*far*near)/(far-near);
   return [(2*(p[0]-x0)/width-1)*d,(1-2*(p[1]-y0)/height)*d,z,d];
  }
  // Small basis offsets stay inside a nearby mirror's optical depth.
  const step=.05,origin=clip([0,0,0]),axes=[[step,0,0],[0,step,0],[0,0,step]].map(clip);
  camera.projectionMatrix.set(...origin.flatMap((o,i)=>[(axes[0][i]-o)/step,(axes[1][i]-o)/step,(axes[2][i]-o)/step,o]));
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const boxSize=sourceBox.getSize(new THREE.Vector3()),center=sourceBox.getCenter(new THREE.Vector3());
  asset.scale.set(L/boxSize.x,W/boxSize.y,H/boxSize.z);
  asset.position.set(-center.x*asset.scale.x,-center.y*asset.scale.y,-sourceBox.min.z*asset.scale.z);
  const light=clamp(env.ambient??1,.12,1.3);
  hemisphere.intensity=2*light;key.intensity=3.1*light;fill.intensity=1.15*light;
  for(const {mat,name,color,emissive,intensity} of materials){
   if(color&&mat.color){mat.color.copy(color);if(!mat.map&&/^#[0-9a-f]{6}$/i.test(col||'')&&/paint|coachwork|bodywork/.test(name))mat.color.set(col);}
   if(emissive&&mat.emissive){
    mat.emissive.copy(emissive);mat.emissiveIntensity=intensity??1;
    if(actor?.braking&&/brake|tail.?light|rear.?lamp/.test(name)){mat.emissive.set(0xff2015);mat.emissiveIntensity=2.5;}
   }
  }
  renderer.render(scene,camera);
  env.ctx.drawImage(canvas,x0,y0,width,height);
  pilot.draws[env.preview?'garage':env.mirror?'mirror':'main']++;
  return true;
 }catch(e){pilot.lastDrawError=String(e);return false;}
};
init().catch(e=>{pilot.state='failed';pilot.error=String(e);console.warn('Driving real mesh pilot:',e);});
