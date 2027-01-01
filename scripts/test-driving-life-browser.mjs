// Real Chromium controls, simulation frames, saves and worker. Fixture state
// lives only in a disposable local browser context, outside the account host.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const host=process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787';
const url=host+'/academy/driving-world.html';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const marker=' function practicalLoad(';
assert.equal(html.split(marker).length,2,'expected one driving fixture anchor');
// Step the real frame handler at fixed intervals while a key/finger is held.
// Keep Playwright's own animation frames untouched for pointer hit testing.
const fixture=`
 const sceneBodies=E.pedestrianSceneBodies;
 let parkedOccluder=null;
 E.pedestrianSceneBodies=function(...args){
  if(life?.foot()&&args[4]&&args[5])parkedOccluder=[args[5].x,args[5].y];
  return sceneBodies.apply(this,args);
 };
 window.__lifeTest={
  parkedOccluder:()=>parkedOccluder,
  step(){frame(last?last+100:1000);},
  state(){return {parked:[g.index,g.x,g.y,g.a,g.dist,g.fuel,g.bank],brake:g.handbrake,
   avatar:life.pose(),held:held.size,job:g.career?.active,balance:g.career?.balance,
   history:g.career?.history,damage:g.damage,destination:gpsDestination?.site,route:!!gpsRoute};},
  licensed(){
   const category=E.vehicle(g.index).cat;
   E.restoreDrivingLicences(g,{licences:{[category]:{status:'licensed',testVersion:1,routeId:'QA-001',awardedAt:g.worldT,penaltyBaseline:0}}});
  },
  nightInspection(){
   const Player=TrenerkiDrivingPlayer.create(E);
   const probe=TrenerkiDrivingLife.createAssistance(E);
   g.worldT=new Date(2026,11,15,1,0,0).getTime()/1000;
   delete g.assistedDay;
   g.roadQuiz=null;
   g.v=0;
   for(const car of E.parkedCars.slice(0,500)){
    if(!Number.isInteger(car.site))continue;
    // Find a real parking lot with a clear inspection path. Only this disposable test sets positions.
    const a=car.a;
    Object.assign(g,{x:car.x+Math.cos(a)*12,y:car.y+Math.sin(a)*12,a,playerAvatar:{version:1,outside:true,x:car.x,y:car.y,a,walkDistance:0,parked:{index:g.index,x:car.x+Math.cos(a)*12,y:car.y+Math.sin(a)*12,a}}});
    const event=probe.scan(g,0,true);
    if(!event?.check||event.id!==car.id)continue;
    const [front,rear]=event.check.points;
    Object.assign(g.playerAvatar,{x:front.x,y:front.y,a:Math.atan2(rear.y-front.y,rear.x-front.x),walking:false,v:0});
    // Ensure the nearest eligible car doesn't change at the first checkpoint.
    const at=probe.scan(g,0,true);
    if(at?.id!==car.id||!at.check?.near)continue;
    return {front,rear,id:car.id,site:event.place};
   }
   throw Error('No accessible real night inspection site');
  },
  workshop(){
   Object.assign(g,{x:E.salvageYard.x+48,y:E.salvageYard.y+76,v:0,handbrake:false,damage:{severity:.04,angle:.2,side:-1}});
   g.career.balance=300;
  }
 };
`;
const body=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(marker,fixture+marker);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const mobile of [false,true]){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:800};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  page.on('console',m=>{if(m.text().includes('Driving 3D render failed'))errors.push(m.text());});
  await page.route(url,route=>route.fulfill({contentType:'text/html',body}));
  const tap=selector=>{
   const button=typeof selector==='string'?page.locator(selector):selector;
   return mobile?button.tap():button.click();
  };
  const panel=async()=>{
   await tap('#settings-toggle');
   await tap('#drive-life-toggle');
   await page.locator('#drive-life').waitFor({state:'visible'});
  };
  const state=()=>page.evaluate(()=>window.__lifeTest.state());
  const step=()=>page.evaluate(()=>window.__lifeTest.step());
  const ready=()=>page.waitForFunction(()=>!!window.__lifeTest,null,{timeout:120000});
  await page.goto(url,{waitUntil:'commit'});
  await ready();
  await tap('#road-quiz-0');
  await step();
  const before=await state();
  assert.ok(await page.locator('#seat-toggle').isVisible());
  await tap('#seat-toggle');
  assert.ok((await state()).avatar,'direct exit from the game screen');
  await step();
  assert.equal(await page.locator('#seat-toggle').textContent(),'WSIĄDŹ');
  assert.ok(await page.locator('#walk-bearing').isVisible());
  if(mobile)await tap('#sl');else await page.keyboard.press('ShiftLeft');
  await step();
  const jogged=await state();
  assert.ok(jogged.avatar.walkDistance>0,'short run tap preserved');
  assert.deepEqual(jogged.parked,before.parked);
  assert.ok(await page.locator('#handbrake').isHidden(),'handbrake belongs in the car only');
  if(mobile){
   const run=await page.locator('#sl').boundingBox(),seat=await page.locator('#seat-toggle').boundingBox();
   assert.ok(run.width>=seat.width*1.85,'use the free space for running');
   assert.equal(await page.getByRole('button',{name:'Do auta',exact:true}).count(),0);
  }else await page.keyboard.press('Space');
  await step();
  await tap('#seat-toggle');
  assert.equal((await state()).avatar,null,'direct reentry');
  if(mobile)assert.ok(await page.locator('#handbrake').isVisible(),'handbrake restored on reentry');
  await page.keyboard.press('e');
  assert.ok((await state()).avatar,'keyboard exit');
  await page.keyboard.press('e');
  assert.equal((await state()).avatar,null,'keyboard reentry');
  await tap('#world-actions');
  assert.ok(await page.locator('#drive-life').isVisible());
  await tap('#drive-life-close');
  await panel();
  assert.equal(await page.locator('#drive-life-jobs [data-offer]').count(),0,'locked before licence');
  await tap('#drive-life-repair');
  assert.match(await page.locator('#drive-life-result').innerText(),/Dojedź do warsztatu/);
  await page.waitForFunction(()=>/[1-9]\d* lokali, [1-9]\d* mieszkańców/.test(document.getElementById('drive-life-world').textContent));
  await tap('#drive-life-brake');
  assert.equal((await state()).brake,true);
  await tap('#drive-life-walk');
  const outside=await state();
  assert.ok(outside.avatar,'character at door');
  assert.ok(await page.locator('#vehicle').isDisabled());
  await step();
  assert.equal(await page.locator('#map').getAttribute('data-on-foot'),'true');
  assert.ok(await page.locator('#mirrors').isHidden(),'no dashboard mirrors while walking');
  const expectedDistance=Math.round(Math.hypot(outside.avatar.x-before.parked[1],outside.avatar.y-before.parked[2]));
  const label=await page.locator('#walk-bearing > :last-child').innerText();
  if(label.startsWith('AUTO'))assert.equal(label,'AUTO '+expectedDistance+' m','distance relative to the parked car');
  assert.deepEqual(await page.evaluate(()=>window.__lifeTest.parkedOccluder()),before.parked.slice(1,3),'parked car occluder stays at the vehicle pose');
  assert.equal(await page.locator('#map').getAttribute('data-render'),'ok');
  if(mobile){
   const cdp=await page.context().newCDPSession(page);
   const {x,y,width,height}=await page.locator('[data-key="gas"]').boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
   await step();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await cdp.detach();
  }else{
   await page.keyboard.down('w');
   await step();
   await page.keyboard.up('w');
  }
  const walked=await state();
  assert.ok(walked.avatar.walkDistance>outside.avatar.walkDistance,'walked using actual input');
  assert.equal(walked.held,0,'no stuck controls');
  assert.deepEqual(walked.parked,before.parked);
  await tap('#settings-toggle'); // pauses and saves through the game
  assert.equal((await state()).brake,true,'pause keeps the parked car braked on foot');
  await page.reload({waitUntil:'commit'});
  await ready();
  const restored=await state();
  assert.deepEqual(restored.parked,before.parked);
  assert.equal(restored.avatar?.walkDistance,walked.avatar.walkDistance,'reload while on foot');
  assert.equal(restored.brake,true);
  assert.equal(await page.locator('#road-quiz').isVisible(),false);
  await panel();
  await tap('#drive-life-walk');
  assert.equal((await state()).avatar,null,'entered parked vehicle');
  assert.ok(await page.locator('#vehicle').isEnabled());
  await page.evaluate(()=>window.__lifeTest.licensed());
  await panel();
  const offer=page.locator('#drive-life-jobs [data-offer]').first();
  const id=await offer.getAttribute('data-offer');
  await tap(offer);
  const accepted=await state();
  assert.equal(accepted.job.id,id);
  assert.equal(accepted.job.phase,'pickup');
  await tap('#drive-life-job-settle');
  assert.match(await page.locator('#drive-life-result').innerText(),/Najpierw odbierz/);
  assert.equal((await state()).balance,1000,"one starting credit survives reload");
  await tap('#drive-life-job-gps');
  assert.equal((await state()).destination,accepted.job.pickup.site);
  assert.equal((await state()).route,true);
  await page.reload({waitUntil:'commit'});
  await ready();
  assert.equal((await state()).job?.instance,accepted.job.instance,'active job survived reload');
  await panel();
  await tap('#drive-life-job-cancel');
  assert.equal((await state()).job.instance,accepted.job.instance,'first click asks for confirmation');
  await tap('#drive-life-job-cancel');
  assert.match(await page.locator('#drive-life-result').innerText(),/Anulowano/);
  assert.equal((await state()).job,null);
  assert.equal((await state()).balance,1000,'no pay for cancelling a job');
  await tap('#drive-life-close');
  await page.evaluate(()=>window.__lifeTest.workshop());
  await panel();
  await tap('#drive-life-brake');
  await tap('#drive-life-repair');
  const quote=await page.locator('#drive-life-repair').innerText();
  const amount=Number(quote.match(/(\d+) TR/)?.[1]);
  assert.ok(amount>0&&amount<300,quote+' / '+await page.locator('#drive-life-result').innerText());
  await tap('#drive-life-close');
  await panel();
  await tap('#drive-life-brake');
  await tap('#drive-life-repair');
  assert.equal((await state()).balance,300,'must reconfirm after reopening');
  await tap('#drive-life-repair');
  const repaired=await state();
  assert.equal(repaired.damage,null);
  assert.equal(repaired.balance,300-amount);
  assert.equal(repaired.history.filter(h=>h.type==='repair').length,1);
  assert.equal(repaired.parked.at(-1),before.parked.at(-1),'training bank unchanged');
  await tap('#drive-life-close');
  const inspection=await page.evaluate(()=>window.__lifeTest.nightInspection());
  await step();
  await tap('#world-actions');
  assert.match(await page.locator('#drive-life-assistance').innerText(),/Nocna kontrola świateł/);
  await tap('#drive-light-check');
  assert.match(await page.locator('#drive-life-result').innerText(),/Przód sprawny/);
  assert.equal(await page.locator('#drive-light-check').count(),0,'rear inspection cannot be skipped from front');
  await tap('#drive-life-close');
  const beforeWalk=await state();
  if(mobile){
   const cdp=await page.context().newCDPSession(page);
   const {x,y,width,height}=await page.locator('[data-key="gas"]').boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
   for(let i=0;i<40;i++){
    await step();
    const a=(await state()).avatar;
    if(Math.hypot(a.x-inspection.rear.x,a.y-inspection.rear.y)<.75)break;
   }
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
  }else{
   await page.keyboard.down('w');
   for(let i=0;i<40;i++){
    await step();
    const a=(await state()).avatar;
    if(Math.hypot(a.x-inspection.rear.x,a.y-inspection.rear.y)<.75)break;
   }
   await page.keyboard.up('w');
  }
  const afterWalk=await state();
  assert.ok(afterWalk.avatar.walkDistance>beforeWalk.avatar.walkDistance,'walk between real light checkpoints');
  assert.deepEqual(afterWalk.parked,beforeWalk.parked);
  await tap('#world-actions');
  await tap('#drive-light-check');
  await tap('#drive-light-drive');
  assert.match(await page.locator('#drive-life-result').innerText(),/Nie: po zmroku/);
  assert.ok(await page.locator('#drive-light-repair').isVisible(),'incorrect choice does not complete event');
  await tap('#drive-light-repair');
  assert.match(await page.locator('#drive-life-result').innerText(),/Zadanie zakończone/);
  assert.ok(await page.locator('#drive-life-assistance').isHidden());
  await tap('#drive-life-close');
  assert.ok((await state()).avatar,'back to free walking');
  assert.equal((await state()).balance,repaired.balance,'no virtual pay for inspection');
  console.log('NIGHT LIGHT EVENT PASS',viewport.width,inspection.site);
  assert.deepEqual(errors,[]);
  console.log('LIFE UI PASS',viewport.width,'registry, exit, walk, 3D, restore, reentry, job, GPS, cancellation, workshop');
  await page.close();
 }
}finally{await browser.close();}
