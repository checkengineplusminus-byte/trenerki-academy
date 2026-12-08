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
}finally{await browser.close();}
