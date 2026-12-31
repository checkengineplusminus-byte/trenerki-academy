// Real DOM and touch/pointer pairing, with a fixed simulation clock.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const url=(process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787')+'/academy/driving-world.html';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const marker=' function practicalLoad(';
assert.equal(html.split(marker).length,2);
const fixture=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(marker,`
 window.__onFoot=()=>{
  frame(last?last+100:1000);
  return {p:life.pose(),yaw:walkView(),camera:cameraState?.angle,touch:!!walkStick,fingers:fingers.size,held:held.size};
 };
`+marker);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--disable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
 page.setDefaultTimeout(120000);
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:fixture}));
 await page.goto(url,{waitUntil:'commit'});
 await page.waitForFunction(()=>window.__onFoot!==undefined);
 const step=()=>page.evaluate(()=>window.__onFoot());
 const tap=sel=>page.locator(sel).tap();
 await tap('#road-quiz-0');
 await step();
 await tap('#seat-toggle');
 const start=await step();
 assert.ok(start.p);
 const cdp=await page.context().newCDPSession(page);
 const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const shot=async name=>{if(process.env.DRIVE_REVIEW)await page.screenshot({path:process.env.DRIVE_REVIEW+'/stick-'+name+'.png'});};
 for(const [width,height] of [[844,390],[320,568],[390,844]]){
  await page.setViewportSize({width,height});
  await step();
  const buttons=await page.locator('#drive-pad button:visible').evaluateAll(buttons=>buttons.map(b=>{
   const r=b.getBoundingClientRect();
   return {label:b.innerText,h:r.height,fit:b.scrollWidth<=b.clientWidth+1,hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  }));
  assert.equal(buttons.length,8);
  assert.ok(buttons.every(b=>b.hit&&b.fit&&b.h>=43),JSON.stringify(buttons));
  await shot(width);
 }
 const r=await page.locator('#walk-stick').boundingBox();
 const position=(u,v)=>({id:1,x:r.x+r.width*(1+u)/2,y:r.y+r.height*(1-v)/2});
 await send('touchStart',position(0,0));
 const idle=await step();
 assert.ok(idle.touch);assert.equal(idle.p.walkDistance,0);
 await send('touchMove',position(-.31,0));
 const slow=await step();
 assert.ok(slow.p.v>0&&slow.p.v<1.5);
 await send('touchMove',position(-.61,0));
 const walk=await step();
 assert.ok(Math.abs(walk.p.v-1.5)<.02);
 await send('touchMove',position(-.86,.86));
 const run=await step();
 assert.ok(run.p.v>2.95&&run.p.v<=3.001);
 const relative=Math.atan2(run.p.y-walk.p.y,run.p.x-walk.p.x)-start.yaw;
 assert.ok(Math.cos(relative+Math.PI/4)>.999,'screen diagonal');
 assert.equal(run.yaw,start.yaw,'avatar turns without spinning the camera');
 await shot('diagonal');
 await send('touchEnd');
 const stop=await step();
 assert.equal(stop.p.walkDistance,run.p.walkDistance);
 assert.equal(stop.p.v,0);
 assert.ok(!stop.touch&&!stop.fingers&&!stop.held);
 await send('touchStart',position(0,1));
 await send('touchCancel');
 assert.equal((await step()).p.walkDistance,stop.p.walkDistance);
 const view=await page.locator('#map').boundingBox();
 const eye=x=>({x:view.x+view.width*x,y:view.y+view.height*.52,id:2});
 await send('touchStart',eye(.5));
 await send('touchMove',eye(.75));
 await send('touchEnd');
 const rotated=await step();
 assert.ok(Math.abs(rotated.yaw-start.yaw)>.35,'look around');
 assert.equal(rotated.p.walkDistance,stop.p.walkDistance);
 await tap('#handbrake');await step();
 await tap('#seat-toggle');assert.equal((await step()).p,null);
 await page.keyboard.press('e');await step();
 await page.keyboard.down('ShiftLeft');
 const standing=await step();assert.equal(standing.p.v,0);
 await page.keyboard.down('a');
 const left=await step();
 assert.ok(left.p.v>2.95);
 assert.ok(Math.sin(Math.atan2(left.p.y-standing.p.y,left.p.x-standing.p.x)-standing.yaw)<-.99);
 await page.keyboard.up('a');await page.keyboard.up('ShiftLeft');
 assert.equal((await step()).p.v,0);
 await page.keyboard.down('ArrowDown');
 const back=await step();
 assert.ok(Math.cos(Math.atan2(back.p.y-left.p.y,back.p.x-left.p.x)-standing.yaw)<-.99);
 await page.keyboard.up('ArrowDown');
 await page.keyboard.press('e');assert.equal((await step()).p,null);
 assert.deepEqual(errors,[]);
 console.log('PASS: thumbstick pace, diagonal, camera, release, cancel, WASD, Shift, arrows, seat and three viewport sizes.');
}finally{await browser.close();}
