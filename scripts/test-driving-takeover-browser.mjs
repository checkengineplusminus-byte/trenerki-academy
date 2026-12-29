// Exercise the local game in isolated Chromium contexts. Only the starting
// locations and frame timing are controlled. Input, traffic and saves are real.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const host=process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787';
const url=host+'/academy/driving-world.html';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const marker=' function practicalLoad(';
assert.equal(html.split(marker).length,2,'one world fixture anchor');
const fixture=`
 const playerProbe=TrenerkiDrivingPlayer.create(E);
 const lotCar=E.parkedCars.find(p=>p.id==='park-extra-96-0');
 const describeCar=n=>({id:n.id,model:n.model,color:n.color,...E.npcPoint(n),a:E.npcHeading(n),v:n.v});
 window.__takeover={
  step(){frame(last?last+100:1000);},
  lot(){
   // Seed normal city traffic, then place the player's car in a vacant bay.
   g.worldT=new Date(2026,11,15,12).getTime()/1000;
   for(let i=0;i<20;i++)E.advanceWorld(g,.05);
   Object.assign(g,{x:lotCar.x+7,y:lotCar.y,a:-lotCar.a});
   clearInterpolation();
   return lotCar;
  },
  walk(){
   // Use the same swept collision checks as ordinary movement.
   for(let i=0;i<14;i++)playerProbe.step(g,{moveX:-1,moveY:0,run:true},.1);
   return Math.hypot(g.playerAvatar.x-lotCar.x,g.playerAvatar.y-lotCar.y);
  },
  traffic(){
   for(const n of g.traffic){
    if(n.kind!=='car'||!n.id.startsWith('npc-')||n.v<1||!n.model||n.model===lotCar.model||n.crashed)continue;
    const car=describeCar(n);
    if(Math.hypot(car.x-g.x,car.y-g.y)>100)continue;
    for(const side of [-1,1]){
     const p=E.orientedPoint(car.x,car.y,car.a,.55,side*(E.actorWidth(n)/2+.55));
     if(E.pedestrianSceneBodies(g,p.x,p.y,12).some(b=>E.pedestrianClearance(p,b)<.34))continue;
     Object.assign(g.playerAvatar,{x:p.x,y:p.y,a:car.a});
     clearInterpolation();
     return car;
    }
   }
   throw Error('Expected a moving car with a clear door near the parking lot');
  },
  actor(id){return describeCar(g.traffic.find(n=>n.id===id));},
  waitForStop(){
   for(let i=0;i<100&&!E.policeHold(g);i++)E.advanceWorld(g,.1);
   return g.policeStop?.entry?.kind;
  },
  waitForRelease(){for(let i=0;i<32;i++)E.advanceWorld(g,.1);},
  state(id){
   const near=(x,y)=>E.parkedNear(x,y,1,g);
   return {
    model:E.vehicle(g.index).model,color:g.streetCar?.color,x:g.x,y:g.y,a:g.a,v:g.v,
    foot:life.foot(),held:held.size,pursuit:!!g.pursuit,bank:g.bank,
    patrolGap:g.pursuit?.distance,owned:g.ownedModels||[],
    originalPresent:near(lotCar.x,lotCar.y).some(n=>n.id===lotCar.id),
    oldCars:(g.streetParked||[]).map(n=>({id:n.id,x:n.x,y:n.y,model:n.model,color:n.color,
     copies:near(n.x,n.y).filter(o=>o.id===n.id).length})),
    driverCopies:g.traffic.filter(n=>n.id===id).length,
    render:canvas.dataset.render
   };
  }
 };
`;
const body=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(marker,fixture+marker);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const [width,height,mobile] of [[1280,800,false],[390,844,true],[844,390,true]]){
  const viewport={width,height};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().includes('Driving 3D render failed'))errors.push(m.text());});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
  const tap=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const seat=()=>mobile?tap('#seat-toggle'):page.keyboard.press('e');
  const state=id=>page.evaluate(id=>window.__takeover.state(id),id);
  const step=()=>page.evaluate(()=>window.__takeover.step());
  async function ready(){
   await page.waitForFunction(()=>!!window.__takeover,null,{timeout:120000});
   if(await page.locator('#road-quiz-0').isVisible())await tap('#road-quiz-0');
   await step();
  }
  async function drive(){
   const before=await state();
   if(mobile){
    const cdp=await page.context().newCDPSession(page);
    const {x,y,width,height}=await page.locator('[data-key="gas"]').boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
    await step();await step();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
   }else{
    await page.keyboard.down('w');
    await step();await step();
    await page.keyboard.up('w');
   }
   const after=await state();
   assert.ok(after.v>0&&Math.hypot(after.x-before.x,after.y-before.y)>.001,'gas moves the vehicle');
   assert.equal(after.held,0,'no stuck keys or fingers');
   assert.equal(after.render,'ok');
  }
  function checkCar(s,target,previous,wanted){
   assert.equal(s.foot,false,'player in the targeted car');
   assert.equal(s.model,target.model,'same model as the chosen vehicle');
   assert.equal(s.color,target.color,'same paint as the chosen vehicle');
   assert.equal(s.pursuit,wanted,'police respond to taking an occupied car');
   assert.equal(s.originalPresent,false,'no duplicate at the original parking bay');
   assert.equal(s.driverCopies,0,'no duplicate in traffic');
   assert.equal(s.oldCars.length,previous.length);
   for(const car of previous){
    const found=s.oldCars.find(n=>Math.hypot(n.x-car.x,n.y-car.y)<.01);
    assert.equal(found?.copies,1,'the previous car is parked exactly once at its last position');
    if(car.model)assert.deepEqual([found.model,found.color],[car.model,car.color]);
   }
  }
  await page.goto(url,{waitUntil:'commit'});
  await ready();
  const parked=await page.evaluate(()=>window.__takeover.lot());
  const start=await state();
  assert.equal(start.originalPresent,true);
  await tap('#seat-toggle');
  assert.ok((await state()).foot);
  assert.ok(await page.evaluate(()=>window.__takeover.walk())<1.8,'walk to the real parking bay');
  await step();
  assert.match(await page.locator('#seat-toggle').textContent(),/WSIĄDŹ/);
  await seat();
  const first=await state(parked.id);
  checkCar(first,parked,[start],false);
  assert.ok(Math.hypot(first.x-parked.x,first.y-parked.y)<.01);
  assert.equal(first.bank,start.bank);
  assert.deepEqual(first.owned,start.owned,'taking a car does not add it to the garage');
  assert.ok(await page.locator('#police-request').isHidden());
  await drive();
  await tap('#settings-toggle'); // Pause and save before leaving the car.
  await tap('#settings-close');
  const previous=await state();
  await seat();
  assert.ok((await state()).foot);
  const approach=await page.evaluate(()=>window.__takeover.traffic());
  await step();
  const moving=await page.evaluate(id=>window.__takeover.actor(id),approach.id);
  assert.ok(moving.v>0&&Math.hypot(moving.x-approach.x,moving.y-approach.y)>.01,'target is moving');
  assert.equal((await state(moving.id)).driverCopies,1);
  assert.match(await page.locator('#seat-toggle').textContent(),/UKRADNIJ/);
  await seat();
  const stolen=await state(moving.id);
  checkCar(stolen,moving,[start,previous],true);
  assert.ok(Math.hypot(stolen.x-moving.x,stolen.y-moving.y)<.01,'enter at current traffic position');
  assert.ok(Math.cos(stolen.a-moving.a)>.999,'same direction of travel');
  assert.equal(stolen.bank,start.bank);
  await drive();
  assert.ok(stolen.patrolGap>0&&(await state()).patrolGap<stolen.patrolGap,'police car closes the gap');
  assert.match(await page.locator('#police-request').innerText(),/POLICJ|POŚCIG/i);
  assert.ok(await page.locator('#police-request').isVisible());
  await tap('#settings-toggle');
  const saved=await state(moving.id);
  await page.reload({waitUntil:'commit'});
  await ready();
  const resumed=await state(moving.id);
  checkCar(resumed,moving,[start,previous],true);
  assert.deepEqual(resumed.owned,start.owned);
  assert.ok(Math.abs(resumed.patrolGap-saved.patrolGap)<.1,'patrol resumes at the saved distance');
  assert.ok(Math.hypot(resumed.x-saved.x,resumed.y-saved.y)<.01,'journey resumed at saved location');
  assert.ok(await page.locator('#police-request').isVisible(),'pursuit visible after reload');
  await drive();
  checkCar(await state(moving.id),moving,[start,previous],true);
  await tap('#settings-toggle');
  await tap('#settings-close');
  assert.equal(await page.evaluate(()=>window.__takeover.waitForStop()),'theft');
  await step();
  assert.ok(await page.locator('#police').isVisible());
  assert.ok(await page.locator('#police-release').isDisabled());
  assert.doesNotMatch(await page.locator('#police-details').innerText(),/undefined|NaN/);
  await page.evaluate(()=>window.__takeover.waitForRelease());
  await step();
  await tap('#police-release');
  assert.ok(await page.locator('#police').isHidden());
  assert.equal((await state()).pursuit,false,'release ends the pursuit');
  await drive();
  assert.deepEqual(errors,[]);
  console.log('TAKEOVER PASS',viewport.width,parked.model,moving.model,'parking, traffic, police, gas and reload');
  await page.close();
 }
}finally{await browser.close();}
