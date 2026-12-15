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
 window.__lifeTest={
  step(){frame(last?last+100:1000);},
  state(){return {parked:[g.index,g.x,g.y,g.a,g.dist,g.fuel,g.bank],brake:g.handbrake,
   avatar:life.pose(),held:held.size,job:g.career?.active,balance:g.career?.balance,
   history:g.career?.history,damage:g.damage,destination:gpsDestination?.site,route:!!gpsRoute};},
  licensed(){
   const category=E.vehicle(g.index).cat;
   E.restoreDrivingLicences(g,{licences:{[category]:{status:'licensed',testVersion:1,routeId:'QA-001',awardedAt:g.worldT,penaltyBaseline:0}}});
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
  const before=await state();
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
  assert.equal((await state()).balance,0);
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
  assert.equal((await state()).balance,0,'no pay for cancelling a job');
  await tap('#drive-life-close');
  await page.evaluate(()=>window.__lifeTest.workshop());
  await panel();
  await tap('#drive-life-brake');
  await tap('#drive-life-repair');
  const quote=await page.locator('#drive-life-repair').innerText();
  const amount=Number(quote.match(/(\d+) zł/)?.[1]);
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
  assert.deepEqual(errors,[]);
  console.log('LIFE UI PASS',viewport.width,'registry, exit, walk, 3D, restore, reentry, job, GPS, cancellation, workshop');
  await page.close();
 }
}finally{await browser.close();}
