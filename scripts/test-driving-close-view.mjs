import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const base=process.argv[2]||'http://127.0.0.1:8787';
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 for(const viewport of [{width:390,height:760},{width:1280,height:760}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Expose the actual game's state to the fixture; the production engine,
  // frame loop, camera and Canvas drawing are otherwise unchanged.
  await page.route('**/academy/driving-close-test',route=>route.fulfill({contentType:'text/html',body:readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;window.__qaSave=()=>save();function save(){')}));
  await page.goto(base+'/academy/driving-close-test');
  await page.locator('#road-quiz-0').click();
  assert.equal(await page.locator('#mirrors').isVisible(),false);
  for(let i=0;i<3;i++)await page.locator('#zoom').click();
  await page.locator('#mirrors').waitFor({state:'visible'});
  await page.evaluate(()=>{
   const g=window.__qaGame(),E=window.__qaEngine,loc=E.locate(g.x,g.y,g.a),d=loc.dir===1?loc.u:loc.r.len-loc.u,base=loc.side*loc.dir;
   g.traffic=[-1,1].map(side=>({id:side<0?'mirror-left-fixture':'mirror-right-fixture',kind:'car',model:'polonez',road:loc.r.id,dir:loc.dir,d:d-1,lateral:base+side*4.5,v:0,wait:3,crashed:true,crashAt:g.worldT,color:side<0?'#ff00ff':'#00ffff'}));
   g.v=0;window.__qaFrontD=d+18;
  });
  const colors=()=>page.evaluate(()=>['mirror-left','mirror-right'].map(id=>{
   const canvas=document.getElementById(id),pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let magenta=0,cyan=0;
   for(let i=0;i<pixels.length;i+=4){if(pixels[i]===255&&pixels[i+1]===0&&pixels[i+2]===255)magenta++;if(pixels[i]===0&&pixels[i+1]===255&&pixels[i+2]===255)cyan++;}
   return {id,magenta,cyan,width:canvas.width,height:canvas.height};
  }));
  await page.waitForFunction(()=>document.getElementById('mirror-left').width>1);await page.waitForTimeout(150);
  const first=await colors();assert.ok(first[0].magenta>2&&first[0].cyan===0&&first[1].cyan>2&&first[1].magenta===0,'each side mirror shows its own passing car: '+JSON.stringify(first));
  await page.evaluate(()=>{const g=window.__qaGame();g.traffic.find(n=>n.id==='mirror-left-fixture').color='#e9d347';});
  await page.waitForTimeout(150);const changed=await colors();assert.ok(changed[0].magenta===0&&changed[1].cyan>2,'mirrors reflect live actor colours');
  await page.screenshot({path:'/tmp/driving-close-'+viewport.width+'.png'});
  await page.evaluate(()=>{for(const n of window.__qaGame().traffic)n.d=window.__qaFrontD;});
  await page.waitForTimeout(150);assert.ok((await colors()).every(p=>p.cyan===0&&p.magenta===0),'vehicles ahead are excluded');
  const clock=await page.evaluate(()=>window.__qaGame().worldT);
  await page.evaluate(()=>{const end=performance.now()+1250;while(performance.now()<end){/* reproduce a blocked browser frame */}});
  await page.waitForTimeout(100);
  const after=await page.evaluate(()=>({time:window.__qaGame().worldT,exists:window.__qaGame().traffic.some(n=>n.id==='mirror-left-fixture')}));
  assert.ok(after.time-clock<.8&&after.exists,'a visible frame stall must not skip the world or erase a visible actor');
  const hiddenAdvance=await page.evaluate(()=>{
   const g=window.__qaGame(),time=g.worldT,pose={x:g.x,y:g.y},now=Date.now,at=now();
   Object.defineProperty(document,'hidden',{configurable:true,value:true});Date.now=()=>at;document.dispatchEvent(new Event('visibilitychange'));
   Object.defineProperty(document,'hidden',{configurable:true,value:false});Date.now=()=>at+60000;document.dispatchEvent(new Event('visibilitychange'));Date.now=now;
   return {elapsed:g.worldT-time,moved:Math.hypot(g.x-pose.x,g.y-pose.y)};
  });
  assert.ok(Math.abs(hiddenAdvance.elapsed-60)<.001&&hiddenAdvance.moved===0,'hidden-tab time must advance without relocating the player');
  await page.locator('#settings-toggle').click();await page.locator('#mirrors').waitFor({state:'hidden'});
  await page.locator('#settings-close').click();await page.locator('#mirrors').waitFor({state:'visible'});
  await page.evaluate(()=>{const g=window.__qaGame();g.wheelDamage=[1,.3,0,0];g.v=0;window.__qaSave();});
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>window.__qaGame().wheelDamage),[1,.3,0,0],'wheel condition survives a real saved-page reload');
  await page.evaluate(()=>{const g=window.__qaGame(),station=window.__qaEngine.stations[0];Object.assign(g,{x:station.x,y:station.y,v:0});});
  await page.locator('#repair').waitFor({state:'visible'});await page.locator('#repair').click();
  assert.deepEqual(await page.evaluate(()=>window.__qaGame().wheelDamage),[0,0,0,0],'station service button repairs wheels');
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>window.__qaGame().wheelDamage),[0,0,0,0],'repair remains saved after reload');
  assert.deepEqual(errors,[]);
  console.log('PASS '+viewport.width+'px: independent passing cars in side mirrors, live colour change, front exclusion, no clock jump after a stalled frame, menu isolation, wheel damage reload and station service');
  await context.close();
 }
}finally{await browser.close();}
