import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=process.argv[2]||'http://127.0.0.1:8787';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [width,height] of [[390,700],[1280,720]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().includes('Driving 3D render failed'))errors.push(m.text());});
  // Explicitly permit software GL in this test only. The game itself requests hardware.
  await page.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(kind,options,...args){
    if(kind==='webgl2'&&options?.failIfMajorPerformanceCaveat===true&&options?.depth===false){
     const gl=get.call(this,kind,{...options,failIfMajorPerformanceCaveat:false},...args);
     if(gl){
      window.roadGl=gl;window.framesWithRoads=0;
      const draw=gl.drawArrays;
      gl.drawArrays=function(...params){draw.apply(gl,params);if(params[2]>0)window.framesWithRoads++;};
     }
     return gl;
    }
    return get.call(this,kind,options,...args);
   };
  });
  await page.goto(origin+'/academy/driving-world.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.framesWithRoads>=2&&document.querySelector('#map').dataset.roadBackend==='webgl2');
  await page.locator('#road-quiz-0').click();
  await page.locator('#map').click();
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0);
  const frames=await page.evaluate(()=>{
   const gl=window.roadGl,ext=gl.getExtension('WEBGL_lose_context');
   if(!ext||gl.getError()!==gl.NO_ERROR)throw Error('Missing healthy WebGL road context');
   window.roadExt=ext;ext.loseContext();return window.framesWithRoads;
  });
  await page.waitForFunction(()=>document.querySelector('#map').dataset.roadBackend==='canvas'&&document.querySelector('#map').dataset.render==='ok');
  await page.keyboard.up('ArrowUp');
  await page.evaluate(()=>window.roadExt.restoreContext());
  await page.waitForFunction(n=>window.framesWithRoads>n&&document.querySelector('#map').dataset.roadBackend==='webgl2',frames,{timeout:90000});
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'/tmp/trenerki-driving-roads-'+width+'.png'});
  console.log('PASS WebGL road pass, driving, loss, Canvas fallback and restored buffers',width,frames);
  await page.close();
 }
}finally{await browser.close();}
