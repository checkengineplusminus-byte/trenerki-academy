// Chromium integration test. No sign in, saves only in a disposable origin.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const root=process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787';
const url=root+'/academy/driving-world.html';
const src=readFileSync('public/academy/driving-world.html','utf8');
const marker=' function practicalLoad(';
assert.equal(src.split(marker).length,2);
const fixture=src.replace(marker,`
 window.__qaControls={
  state(){return {foot:!!life?.foot(),heading:g.playerAvatar?.a,walking:g.playerAvatar?.walking,speed:g.playerAvatar?.v,
    angle:g.a,v:g.v,wheel:g.steering,skid:g.driftSlip,keys:[...held.values()],puffs:exhaust.puffs.length,player:vehicleAudio?.state(),
    s:audio?.state,running,manual:g.gasManual,error:renderFailed}},
  seed(){
   clearHeld();g=E.fresh(E.R.vehicles.findIndex(v=>v.model==="126p"));g.worldT=Date.now()/1000;
   g.weather=weather;g.t=10;g.v=12;g.turnHelp=false;running=false;
   clearInterpolation();hud();
  }
 };
`+marker);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const [width,height,touch] of [[1280,800,false],[390,844,true],[844,390,true]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,timezoneId:'Europe/Warsaw'});
  const p=await context.newPage(),err=[];
  p.setDefaultTimeout(55000);
  p.on('pageerror',e=>err.push(e.message));
  p.on('console',m=>{if(/Driving 3D render failed|Dźwięk pojazdu niedostępny|Wyłączono dźwięk/.test(m.text()))err.push(m.text());});
  await p.route(url,r=>r.fulfill({contentType:'text/html',body:fixture}));
  await p.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-13T11:22:00Z')});
  const tap=sel=>touch?p.locator(sel).tap():p.locator(sel).click();
  const seat=()=>touch?tap('#seat-toggle'):p.keyboard.press('KeyE');
  const state=()=>p.evaluate(()=>window.__qaControls.state());
  const shot=label=>process.env.DRIVE_REVIEW?p.screenshot({path:process.env.DRIVE_REVIEW+'/'+label+width+'.png'}):null;
  await p.goto(url);await tap('#road-quiz-0');
  await p.waitForFunction(()=>document.querySelector('#map').dataset.render==='ok');
  assert.equal(await p.locator('#drive-pad').isVisible(),touch);
  assert.equal(await p.locator('#key-guide').isVisible(),!touch);
  if(!touch)assert.match(await p.locator('#key-guide').innerText(),/hamulec.*|Spacja/);
  await shot('car');
  const checkWallet=async foot=>{
   const visible=sel=>p.locator(sel).isVisible();
   assert.ok(await visible('#wallet-open'));
   assert.ok(!await visible('#legal-points')&&!await visible('#points'));
   if(touch)await tap('#wallet-open');else await p.keyboard.press('KeyP');
   await p.locator('#wallet-panel').waitFor();
   for(const id of ['wallet-cash','wallet-spend','bank','points','point-details','legal-points','fines-pln']){
    assert.ok(await visible('#'+id)&&!!await p.locator('#'+id).textContent(),id);
   }
   assert.ok(await p.locator('#game').evaluate(n=>n.inert));
   await p.keyboard.press('KeyE');assert.equal((await state()).foot,foot);
   if(touch)await tap('#wallet-close');else await p.keyboard.press('Escape');
   assert.ok(!await visible('#wallet-panel'));
  };
  await checkWallet(false);
  await seat();
  await p.waitForFunction(()=>document.querySelector('#map').dataset.onFoot==='true');
  await p.waitForTimeout(780);await shot('walking');await checkWallet(true);
  const info=await p.evaluate(()=>[...document.querySelectorAll('#drive-pad button')].filter(b=>b.offsetWidth>0).map(b=>{
   const r=b.getBoundingClientRect();return {v:b.innerText,h:r.height,fit:b.scrollWidth<=b.clientWidth+1,hit:b.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))};
  }));
  assert.equal(info.length,touch?8:0);
  if(touch){
   assert.ok(info.every(b=>b.h>=43&&b.fit&&b.hit),JSON.stringify(info));
   const all=info.map(b=>b.v).join(' ');
   assert.match(all,/Biegnij/);assert.doesNotMatch(all,/RĘCZNY|HAMUJ|GAZ|STOP|PRAWO|LEWO/);
  }else assert.match(await p.locator('#key-guide').innerText(),/Shift/);
  await seat();await p.waitForFunction(()=>document.querySelector('#map').dataset.onFoot==='false');
  assert.equal(await p.locator('#seat-toggle').evaluate(el=>el.closest('.stage')!==null),true);
  await seat();await p.waitForFunction(()=>document.querySelector('#map').dataset.onFoot==='true');
  const cdp=touch?await context.newCDPSession(p):null;
  const point=async (sel,id)=>{const r=await p.locator(sel).boundingBox();return {id,x:r.x+r.width*.5,y:r.y+r.height*.5}};
  const contacts=(...points)=>cdp.send('Input.dispatchTouchEvent',{type:points.length?'touchStart':'touchEnd',touchPoints:points});
  if(touch)await contacts(await point('#sl',11));else await p.keyboard.down('ShiftLeft');
  await p.waitForFunction(()=>window.__qaControls.state().keys.includes('run'));
  if(touch)await contacts();else await p.keyboard.up('ShiftLeft');
  await p.waitForFunction(()=>!window.__qaControls.state().keys.length);
  assert.equal((await state()).puffs,0);
  await p.evaluate(()=>window.__qaControls.seed());
  await p.waitForFunction(()=>document.querySelector('#map').dataset.onFoot==='false');
  const k=(name,id)=>point('[data-key="'+name+'"]',id);
  const gas=touch&&await k('gas',21);
  if(touch)await contacts(gas);else await p.keyboard.down('KeyW');
  try{
   await p.waitForFunction(()=>{const a=window.__qaControls.state();return a.player?.sample==="fiat"&&a.puffs>0&&a.s==='running'},null,{timeout:7000});
   if(touch)await contacts(gas,await k('right',22),await k('handbrake',23));
   else{await p.keyboard.down('KeyD');await p.keyboard.down('Space');}
   await p.waitForFunction(()=>Math.abs(window.__qaControls.state().skid)>.08,null,{timeout:5500});
   const result=await state();assert.equal(result.error,false);
   assert.deepEqual([...result.keys].sort(),['gas','handbrake','right']);
   console.log("PASS",width,touch?'touch':'keyboard','on foot, seat, engine, exhaust, 3 simultaneous controls, handbrake slip',result.skid);
  }catch(e){console.log('FAIL',width,await state(),err);throw e}
  finally{if(touch)await contacts();else for(const key of ['KeyD','Space','KeyW'])await p.keyboard.up(key);}
  await tap('#settings-toggle');await tap('#sound');
  assert.equal((await state()).player.active,false);
  assert.deepEqual(err,[]);await context.close();
 }
}finally{await browser.close()}
