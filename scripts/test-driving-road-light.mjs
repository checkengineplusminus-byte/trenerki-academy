import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
function section(a,b){
 const i=html.indexOf(a),j=html.indexOf(b,i+1);assert.ok(i>=0&&j>i);return html.slice(i,j);
}
const chase=new Function(section(' function chaseCamera(',' // Batch the road surface')+';return chaseCamera;')();
let callbacks=0;
const surface=(width,height)=>({canvas:{width,height},createImageData:()=>({data:new Uint8ClampedArray(width*height*4)}),putImageData(img){callbacks++;this.canvas.img=img;}});
const {roadLightImage,reflectedTexture}=new Function('glow','streetSurface',section(' function streetRandom(',' function streetSurface(')+section(' const reflectedLights=', ' function asphaltSky(')+';return {roadLightImage,reflectedTexture};')(()=>{},surface);
let attempts=0;
for(const [w,h] of [[390,700],[844,390],[1280,720],[1920,1080]])for(let step=0;step<16;step++){
 const a=Math.PI*step/8,x=13700,y=21700,f=Math.cos(a),s=Math.sin(a);
 const c=chase(x,y,a,w,h,1,{length:4.4,width:1.85,height:1.45},1,w<900);
 function sample(d,across,z,wet,tint){
  const u=x+d*f-s*across,v=y+d*s+f*across;
  let image=null;
  const ctx={drawImage(sprite,left,top,width,reach){image={sprite,left,top,width,reach,alpha:this.globalAlpha}}};
  roadLightImage(ctx,c,w,h,wet,1,u,v,z,tint,.8);
  if(d< -70){assert.equal(image,null);return;}
  const q=c.project(u,v,-z);
  assert.ok(image&&image.alpha>0&&image.alpha<1);
  assert.ok(Math.abs(q[0]-(image.left+image.width/2))<1e-6);
  assert.ok(Math.abs(q[1]-(image.top+image.reach*.33))<1e-6,'mirror image agrees with emitter below the plane');
  assert.ok(image.width>0&&image.reach>0&&image.reach<=h*.33);
  return image;
 }
 for(const [d,offset,z,tint] of [[-2,.6,.62,'red'],[-2,-.6,.62,'amber'],[15,2,7,'warm'],[22,-3,.67,'white']]){
  const dry=sample(d,offset,z,0,tint),wet=sample(d,offset,z,1,tint);
  assert.ok(wet.alpha>dry.alpha&&wet.reach>=dry.reach);
  assert.equal(dry.sprite,wet.sprite);
  assert.equal(wet.sprite,reflectedTexture(tint));attempts++;
 }
 sample(-90,0,.5,1,'red');
}
assert.equal(callbacks,4,'no texture allocation in subsequent frames');
assert.equal(reflectedTexture('red').img.data[3],0);
console.log('PASS',attempts,'road light projections, 64 views, wet/dry response, four cached textures');
