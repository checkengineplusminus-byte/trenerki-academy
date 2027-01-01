// Disposable contexts only. Exercise native Chromium contacts and the real
// physics loop with a fixed frame clock. Do not write any gameplay state.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const host=process.argv[2]||process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787';
const url=host+'/academy/driving-world.html';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const marker=' function practicalLoad(';
assert.equal(html.split(marker).length,2,'missing fixture anchor');
const fixture=`
 const wheelStep=E.step;
 let sampled=null;
 E.step=function(game,keys,...args){
  if(game===g)sampled={...keys};
  return wheelStep.call(this,game,keys,...args);
 };
 window.__wheelTest={
  advance(n){
   sampled=null;
   for(let i=0;i<n;i++)frame(last?last+100:1000);
   return {keys:sampled,steer:sampled?.wheelSteer??0,rack:g.steering||0,
    heading:g.a,speed:g.v,signal:g.signal,walking:!!life?.foot(),zoom,
    held:[...held.values()],contacts:contacts.size,fingers:fingers.size,
    pressed:document.querySelectorAll('#drive-pad .pressed').length};
  }
 };
`;
const body=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(marker,fixture+marker);
const browser=await chromium.launch({
 executablePath:process.env.DRIVING_QA_CHROMIUM||process.env.CHROMIUM_EXECUTABLE_PATH||undefined
});
const gas='[data-key="gas"]',brake='[data-key="brake"]',reverse='[data-key="reverse"]';
const left='[data-key="left"]',right='[data-key="right"]',wheel='#touch-wheel';
const controls=[gas,brake,reverse,'#handbrake','#sl','#sr'];
const portrait={width:390,height:844},landscape={width:852,height:330};
const headingChange=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function released(state){
 assert.deepEqual(state.held,[],'input remained held');
 assert.equal(state.contacts,0,'stuck control contact');
 assert.equal(state.fingers,0,'stuck touch source');
 assert.equal(state.pressed,0,'stuck button highlight');
}

async function test(mobile){
 const context=await browser.newContext({
  viewport:mobile?portrait:{width:1280,height:800},isMobile:mobile,hasTouch:mobile
 });
 try{
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().includes('Driving 3D render failed'))errors.push(m.text());});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
  const loc=s=>page.locator(s);
  const tap=s=>mobile?loc(s).tap():loc(s).click();
  const step=(n=1)=>page.evaluate(n=>window.__wheelTest.advance(n),n);
  const ready=async()=>{
   await page.waitForFunction(()=>!!window.__wheelTest,null,{timeout:120000});
   if(await loc('#road-quiz-0').isVisible())await tap('#road-quiz-0');
   await step();
   assert.deepEqual(errors,[]);
  };
  const choose=async mode=>{
   await tap('#settings-toggle');
   await tap('#steer-'+mode);
   await tap('#settings-close');
   await step();
  };
  const layout=async mode=>{
   const steering=mode==='wheel';
   assert.equal(await loc('#drive-pad').getAttribute('data-steering'),mode);
   assert.equal(await loc(wheel).isVisible(),steering);
   for(const s of [left,right])assert.equal(await loc(s).isVisible(),!steering);
   const issues=await page.evaluate(selectors=>{
    const errors=[],rects=[];
    for(const selector of selectors){
     const el=document.querySelector(selector),b=el.getBoundingClientRect();
     if(b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)
      errors.push(selector+' outside viewport '+JSON.stringify(b));
     if(b.width<36||b.height<36)errors.push(selector+' too small '+b.width+'×'+b.height);
     const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
     if(!el.contains(hit))errors.push(selector+' covered by '+(hit?.id||hit?.tagName));
     for(const [s,r] of rects){
      if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>.5&&
         Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>.5)errors.push(s+' overlaps '+selector);
     }
     rects.push([selector,b]);
    }
    return errors;
   },[...controls,...(steering?[wheel]:[left,right])]);
   assert.deepEqual(issues,[],JSON.stringify(page.viewportSize())+' '+JSON.stringify(issues));
  };
  await page.goto(url,{waitUntil:'commit'});
  await ready();
  if(!mobile){
   assert.ok(await loc('#drive-pad').isHidden());
   assert.ok(await loc(wheel).isHidden());
   await page.keyboard.down('KeyW');
   await page.keyboard.down('KeyD');
   const driven=await step(3);
   assert.ok(driven.keys?.right&&driven.keys?.gas&&driven.rack>0&&driven.speed>0,JSON.stringify(driven));
   assert.equal(driven.steer,0);
   await page.keyboard.up('KeyD');
   await page.keyboard.up('KeyW');
   released(await step());
   assert.deepEqual(errors,[]);
   console.log('PASS desktop keyboard and hidden touch pad');
   return;
  }

  const cdp=await context.newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const centre=async (selector,id)=>{
   const b=await loc(selector).boundingBox();
   assert.ok(b,selector);
   return {id,x:b.x+b.width/2,y:b.y+b.height/2};
  };
  const grip=async id=>{
   const b=await loc(wheel).boundingBox(),r=Math.min(b.width,b.height)*.39;
   assert.ok(r>=32,'wheel must fit a circular gesture');
   const centre={id,x:b.x+b.width/2,y:b.y+b.height/2};
   const rim=degrees=>{
    const angle=degrees*Math.PI/180;
    return {id,x:centre.x+Math.sin(angle)*r,y:centre.y-Math.cos(angle)*r};
   };
   return {centre,rim};
  };
  await layout('buttons');
  await choose('wheel');
  await layout('wheel');
  await page.reload({waitUntil:'commit'});
  await ready();
  await layout('wheel');
  // Cross the compact-height and wide-pad breakpoints with a saved wheel.
  const sizes=[[320,568],[360,740],[375,812],[430,932],[529,740],[530,740],[667,375],[768,1024]];
  for(const [width,height] of sizes){
   await page.setViewportSize({width,height});
   await layout('wheel');
  }
  await page.setViewportSize(portrait);
  await step();
  await layout('wheel');
  if(process.env.CI)await page.screenshot({path:'/tmp/trenerki-driving-wheel-portrait.png'});

  // The car control must never cover the walking stick or the seat button.
  await tap('#seat-toggle');
  assert.ok((await step()).walking);
  assert.ok(await loc(wheel).isHidden());
  assert.ok(await loc('#walk-stick').isVisible());
  await tap('#seat-toggle');
  assert.equal((await step()).walking,false);
  await layout('wheel');

  const foot=await centre(gas,11),hand=await grip(12);
  await touch('touchStart',foot);
  const start=await step(2);
  assert.ok(start.speed>0&&start.keys.gas);
  await touch('touchStart',foot,hand.rim(0));
  await touch('touchMove',foot,hand.rim(30));
  const slight=await step();
  assert.ok(slight.keys?.gas&&slight.steer>0&&slight.steer<1,JSON.stringify(slight));
  await touch('touchMove',foot,hand.rim(65));
  await touch('touchMove',foot,hand.rim(95));
  const hard=await step(2);
  assert.ok(hard.keys?.gas&&hard.steer>slight.steer&&hard.steer<=1,JSON.stringify(hard));
  assert.ok(hard.rack>0&&headingChange(start.heading,hard.heading)>0,'clockwise input must turn the car right');
  assert.equal(hard.zoom,start.zoom,'wheel and pedal are independent from pinch zoom');

  // A third contact must toggle the indicator exactly once. Release just
  // that finger, then just the wheel while the accelerator remains held.
  const signal=await centre('#sr',13);
  await touch('touchStart',foot,hand.rim(95),signal);
  await touch('touchEnd',signal);
  const blinking=await step();
  assert.equal(blinking.signal,1);
  assert.ok(blinking.steer>0&&blinking.keys?.gas);
  await touch('touchEnd',hand.rim(95));
  const centred=await step(4);
  assert.ok(centred.keys?.gas&&Math.abs(centred.steer)<.02,JSON.stringify(centred));
  await touch('touchEnd');
  released(await step(0));
  await tap('#sl');
  assert.equal((await step(0)).signal,-1);
  await tap('#sl');
  assert.equal((await step(0)).signal,0);

  // Keep the second finger on the wheel while changing pedals.
  const drag=await grip(15),stop=await centre(brake,14),back=await centre(reverse,14);
  await touch('touchStart',stop,drag.centre);
  await touch('touchMove',stop,drag.rim(-90));
  const braking=await step();
  assert.ok(braking.keys?.brake&&braking.steer<0&&braking.speed<centred.speed,JSON.stringify(braking));
  for(let i=0;i<8&&(await step(0)).speed>.01;i++)await step();
  await touch('touchMove',back,drag.rim(-90));
  const reversing=await step(2);
  assert.ok(reversing.keys?.reverse&&!reversing.keys.brake&&reversing.speed<0&&reversing.steer<0,JSON.stringify(reversing));
  await touch('touchCancel');
  released(await step(0));
  const restart=await centre(gas,22);
  await touch('touchStart',restart);
  assert.equal((await step()).steer,0,'cancel must clear the steering input');
  await touch('touchEnd');

  await page.setViewportSize(landscape);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await step();
  await layout('wheel');
  const pedal=await centre(gas,24),landscapeHand=await grip(25);
  if(process.env.CI)await page.screenshot({path:'/tmp/trenerki-driving-wheel-landscape.png'});
  await touch('touchStart',pedal,landscapeHand.rim(0));
  await touch('touchMove',pedal,landscapeHand.rim(-65));
  const turning=await step(2);
  assert.ok(turning.keys?.gas&&turning.steer<0&&turning.rack<0,JSON.stringify(turning));
  // A map shortcut interrupts an active two-finger gesture. Delayed
  // touchend events must not restore the previous command when it closes.
  await page.keyboard.press('KeyM');
  assert.ok(await loc('#overview').isVisible());
  released(await step(0));
  await touch('touchEnd');
  await tap('#map-close');
  const fresh=await centre(gas,26);
  await touch('touchStart',fresh);
  assert.equal((await step(2)).steer,0,'steering reset on menu entry');
  await touch('touchEnd');
  await choose('buttons');
  await layout('buttons');
  await touch('touchStart',await centre(gas,27),await centre(left,28));
  const legacy=await step(2);
  assert.ok(legacy.keys?.gas&&legacy.keys?.left&&legacy.rack<0&&legacy.steer===0,JSON.stringify(legacy));
  await touch('touchEnd');
  released(await step(0));
  assert.equal(await loc('#map').getAttribute('data-render'),'ok');
  assert.deepEqual(errors,[]);
  await cdp.detach();
  console.log('PASS touch wheel, simultaneous pedals and signals, cancel, settings persistence, walking and',sizes.length+2,'touch layouts');
 }finally{
  await context.close();
 }
}
try{
 await test(true);
 await test(false);
}finally{
 await browser.close();
}
