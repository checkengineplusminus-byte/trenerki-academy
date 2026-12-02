import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const base=process.argv[2]||'http://127.0.0.1:8787';
const browser=await chromium.launch();
try{
 for(const viewport of [{width:390,height:760},{width:1280,height:760}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Expose the actual game's state to the fixture; the production engine,
  // frame loop, camera and Canvas drawing are otherwise unchanged.
  await page.route('**/academy/driving-close-test',route=>route.fulfill({contentType:'text/html',body:readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;function save(){')}));
  await page.goto(base+'/academy/driving-close-test');
  await page.locator('#road-quiz-0').click();
  assert.equal(await page.locator('#mirrors').isVisible(),false);
  for(let i=0;i<3;i++)await page.locator('#zoom').click();
  await page.locator('#mirrors').waitFor({state:'visible'});
  await page.evaluate(()=>{
   const g=window.__qaGame(),E=window.__qaEngine,loc=E.locate(g.x,g.y,g.a),d=loc.dir===1?loc.u:loc.r.len-loc.u;
   g.traffic=[{id:'mirror-fixture',kind:'car',model:'polonez',road:loc.r.id,dir:loc.dir,d:d-9,v:0,wait:3,crashed:true,crashAt:g.worldT,color:'#ff00ff'}];
   g.v=0;window.__qaRearD=d-9;window.__qaFrontD=d+18;
  });
  const colors=()=>page.evaluate(()=>['mirror-left','mirror-right'].map(id=>{
   const canvas=document.getElementById(id),pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let magenta=0,cyan=0;
   for(let i=0;i<pixels.length;i+=4){if(pixels[i]===255&&pixels[i+1]===0&&pixels[i+2]===255)magenta++;if(pixels[i]===0&&pixels[i+1]===255&&pixels[i+2]===255)cyan++;}
   return {id,magenta,cyan,width:canvas.width,height:canvas.height};
  }));
  await page.waitForFunction(()=>document.getElementById('mirror-left').width>1);await page.waitForTimeout(150);
  const first=await colors();assert.ok(first.every(p=>p.magenta>2),'rear vehicle must be drawn in both mirrors: '+JSON.stringify(first));
  await page.evaluate(()=>{window.__qaGame().traffic.find(n=>n.id==='mirror-fixture').color='#00ffff';});
  await page.waitForTimeout(150);const changed=await colors();assert.ok(changed.every(p=>p.cyan>2&&p.magenta===0),'mirrors must reflect the actual actor colour');
  await page.screenshot({path:'/tmp/driving-close-'+viewport.width+'.png'});
  await page.evaluate(()=>{window.__qaGame().traffic.find(n=>n.id==='mirror-fixture').d=window.__qaFrontD;});
  await page.waitForTimeout(150);assert.ok((await colors()).every(p=>p.cyan===0),'a vehicle ahead must not remain in a rear-view mirror');
  const clock=await page.evaluate(()=>window.__qaGame().worldT);
  await page.evaluate(()=>{const end=performance.now()+1250;while(performance.now()<end){/* reproduce a blocked browser frame */}});
  await page.waitForTimeout(100);
  const after=await page.evaluate(()=>({time:window.__qaGame().worldT,exists:window.__qaGame().traffic.some(n=>n.id==='mirror-fixture')}));
  assert.ok(after.time-clock<.8&&after.exists,'a visible frame stall must not skip the world or erase a visible actor');
  const hiddenAdvance=await page.evaluate(()=>{
   const g=window.__qaGame(),time=g.worldT,pose={x:g.x,y:g.y},now=Date.now,at=now();
   Object.defineProperty(document,'hidden',{configurable:true,value:true});Date.now=()=>at;document.dispatchEvent(new Event('visibilitychange'));
   Object.defineProperty(document,'hidden',{configurable:true,value:false});Date.now=()=>at+60000;document.dispatchEvent(new Event('visibilitychange'));Date.now=now;
   return {elapsed:g.worldT-time,moved:Math.hypot(g.x-pose.x,g.y-pose.y)};
  });
  assert.ok(Math.abs(hiddenAdvance.elapsed-60)<.001&&hiddenAdvance.moved===0,'hidden-tab time must advance without relocating the player');
  await page.locator('#settings-toggle').click();assert.equal(await page.locator('#mirrors').isVisible(),false);
  await page.locator('#settings-close').click();await page.locator('#mirrors').waitFor({state:'visible'});
  assert.deepEqual(errors,[]);
  console.log('PASS '+viewport.width+'px: real rear traffic in both mirrors, live colour change, front exclusion, no clock jump after a stalled frame, menu isolation');
  await context.close();
 }
}finally{await browser.close();}
