import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const camera=html.slice(html.indexOf(' function chaseCamera('),html.indexOf(' function draw(elapsed='));
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1280,height:760}});
 await page.setContent('<canvas id="gpu" width="1280" height="760"></canvas>');
 await page.addScriptTag({content:camera});
 await page.addScriptTag({path:new URL('../public/academy/driving-world-gpu.js',import.meta.url).pathname});
 const result=await page.evaluate(()=>{
  const canvas=document.getElementById('gpu'),R=DrivingWorldGPU.create(canvas);
  if(!R)throw Error('WebGL2 unavailable');
  const c=chaseCamera(50000,50000,0,1280,760,4,{length:4,width:1.8,height:1.5},1,false);
  const m=R.mesh(DrivingWorldGPU.prism(8,6,5,2));
  if(!R.begin(c,0,1))throw Error('renderer unavailable');
  const positions=[{x:50018,y:50000,z:0},{x:50025,y:50008,z:0}];
  const count=R.draw(m,positions,c.eye,[.72,.69,.62],[.5,.23,.15]);
  const gl=canvas.getContext('webgl2'),p=new Uint8Array(canvas.width*canvas.height*4);
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);
  let opaque=0,roof=0,wall=0;for(let i=0;i<p.length;i+=4){if(p[i+3]>200){opaque++;if(p[i]>p[i+1]*1.5)roof++;else wall++;}}
  const error=gl.getError();R.dispose();return {count,opaque,roof,wall,error};
 });
 assert.equal(result.count,2);assert.equal(result.error,0);assert.ok(result.opaque>1000,JSON.stringify(result));assert.ok(result.roof>50&&result.wall>50,JSON.stringify(result));
 console.log('PASS WebGL2 rendered geometry '+JSON.stringify(result));

 // Exercise the actual transitional adapter used by gameplay (not just
 // standalone drawArraysInstanced). The legacy caller must receive false
 // whenever a solid cannot be rendered, including before contextlost delivery.
 const painters=await page.evaluate(async()=>{
  const results=[];
  for(const [width,height] of [[390,760],[1280,760]]){
   const dest=document.createElement('canvas');dest.width=width;dest.height=height;
   const ctx=dest.getContext('2d',{willReadFrequently:true});
   const camera=chaseCamera(50000,50000,0,width,height,4,{length:4,width:1.8,height:1.5},1,width<500);
   let captured,gl;const original=HTMLCanvasElement.prototype.getContext;
   let painter;
   try{
    HTMLCanvasElement.prototype.getContext=function(type,...args){
     const r=original.call(this,type,...args);if(type==='webgl2'){captured=this;gl=r;}return r;
    };
    painter=DrivingWorldGPU.createSolidPainter();
   }finally{HTMLCanvasElement.prototype.getContext=original;}
   if(!painter||!gl)throw Error('Solid painter unavailable '+width);
   const color='#dd3322';
   // Select a deterministic fully-visible test box using only independent
   // projection bounds; do not select based on the painter's success.
   let fixture;
   for(const d of [14,22,32,45,60,80])for(const size of [2,4,6]){
    const x=camera.eye.x+d,y=camera.eye.y-size/2,top=size;
    const p=[];let near=false;
    for(const a of [x,x+size])for(const b of [y,y+size])for(const z of [0,top]){
     near||=camera.viewDepth(a,b,z)<=camera.near+.05;p.push(camera.project(a,b,z));
    }
    const left=Math.floor(Math.min(...p.map(v=>v[0])))-2,right=Math.ceil(Math.max(...p.map(v=>v[0])))+2,upper=Math.floor(Math.min(...p.map(v=>v[1])))-2,lower=Math.ceil(Math.max(...p.map(v=>v[1])))+2;
    if(!fixture&&!near&&left>=0&&upper>=0&&right<=width&&lower<=height&&right-left>=24&&lower-upper>=24&&right-left<=384&&lower-upper<=384)fixture={x,y,size,top,left,right,upper,lower};
   }
   if(!fixture)throw Error('No bounded fixture '+width);
   const {x,y,size,top,left,right,upper,lower}=fixture;
   const paint=()=>painter.draw(ctx,camera,0,x,y,size,size,top,0,color,1);
   const success=paint(),data=ctx.getImageData(0,0,width,height).data;
   let opaque=0,outside=0,red=0;
   for(let i=0;i<data.length;i+=4)if(data[i+3]>0){
    const px=(i/4)%width,py=Math.floor(i/4/width);
    if(px<left||px>=right||py<upper||py>=lower)outside++;
    if(data[i+3]>200)opaque++;if(data[i]>data[i+1]*2)red++;
   }
   ctx.clearRect(0,0,width,height);
   const rejectsNear=painter.draw(ctx,camera,0,camera.eye.x-1,camera.eye.y-1,2,2,2,0,color,1)===false;
   const ext=gl.getExtension('WEBGL_lose_context');if(!ext)throw Error('Context loss extension unavailable');
   const lostEvent=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('contextlost event timeout')),3000);
    captured.addEventListener('webglcontextlost',()=>{clearTimeout(timer);resolve();},{once:true});
   });
   ext.loseContext();
   const immediate=paint()===false;
   await lostEvent;
   const afterEvent=paint()===false,blank=ctx.getImageData(0,0,width,height).data.every(v=>v===0);
   results.push({width,success,opaque,red,outside,rejectsNear,immediate,afterEvent,blank});
  }
  return results;
 });
 for(const p of painters){
  assert.ok(p.success&&p.opaque>100&&p.red>100&&p.outside===0,'bounded adapter pixels '+JSON.stringify(p));
  assert.ok(p.rejectsNear&&p.immediate&&p.afterEvent&&p.blank,'fallback contract after context loss '+JSON.stringify(p));
 }
 console.log('PASS bounded world painter and immediate context-loss fallback '+JSON.stringify(painters));
}finally{await browser.close();}
