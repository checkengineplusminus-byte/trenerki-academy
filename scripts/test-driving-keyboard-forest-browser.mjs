import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
// These probes inspect unminified physics. Run them on the source host,
// alongside the keyboard bridge. The exported iframe has its own UI checks.
await import('./test-driving-wheel-browser.mjs');
await import('./test-driving-steering.mjs');
const base=process.argv[2]||'http://127.0.0.1:8787',bridge=fs.readFileSync(new URL('../src/drivingKeyboardBridge.mjs',import.meta.url),'utf8');
const browser=await chromium.launch({headless:true});
try{
 for(const [label,time] of [['day','2026-12-02T12:00:00+01:00'],['night','2026-12-02T17:12:00+01:00']]){
  const context=await browser.newContext({viewport:{width:1440,height:900},timezoneId:'Europe/Oslo'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});await page.clock.setFixedTime(new Date(time));
  try{
  await page.route('**/driving-keyboard-bridge.mjs',route=>route.fulfill({contentType:'text/javascript',body:bridge}));
  await page.route('**/driving-host-test',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#14212d;color:white}body{display:flex;flex-direction:column}header{height:35px;flex:none}iframe{flex:1;width:100%;min-height:0;border:0}</style></head><body><header><button id="host-save">Zapisz</button><input id="host-text" aria-label="Notatka"></header><iframe title="Gra" src="/academy/driving-world.html?account=1"></iframe><script type="module">import{installDrivingKeyboardBridge}from'/driving-keyboard-bridge.mjs';const frame=document.querySelector('iframe');window.__qaBridge=true;installDrivingKeyboardBridge({host:window,document,getFrame:()=>frame,origin:location.origin});document.querySelector('#host-save').onclick=()=>frame.contentWindow.postMessage({type:'trenerki-driving-save-now',mode:'journey'},location.origin);addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow)return;if(e.data?.type==='trenerki-driving-save')window.lastSave=e.data.snapshot;if(e.data?.type!=='trenerki-driving-ready')return;window.__qaReady=(window.__qaReady||0)+1;const E=frame.contentWindow.worldEngine(),g=E.fresh(),r=E.roads.find(r=>r.name==='Droga Leśna'&&Math.abs(r.A.x-1000)<1);if(!r)throw Error('Missing forest-road fixture');Object.assign(g,E.lane(r,1,200),{a:r.a});frame.contentWindow.postMessage({type:'trenerki-driving-restore',mode:'journey',snapshot:{version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:g.index,bank:0,game:g}},location.origin)});</script></body></html>`}));
  await page.goto(base+'/driving-host-test');const f=page.frameLocator('iframe');await f.locator('#road-quiz').waitFor({state:'visible',timeout:30000});await f.locator('#road-quiz-0').click();
  assert.ok((await f.locator('#street').textContent()).includes('Droga Leśna'));
  const forest=await f.locator('#map').evaluate(c=>{const E=worldEngine(),r=E.roads.find(r=>r.name==='Droga Leśna'&&Math.abs(r.A.x-1000)<1),p=E.lane(r,1,200,0),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let green=0,count=0;const colors=new Set();for(let i=0;i<data.length;i+=64){const r=data[i],g=data[i+1],b=data[i+2];green+=g>r*1.12&&g>b*1.12&&g>18;count++;colors.add(r+','+g+','+b);}return {left:E.landAt(p.x,p.y-50),right:E.landAt(p.x,p.y+50),height:E.vegetationVariant(p.x,p.y+50,3.7,true).height,green:green/count,colors:colors.size};});
  // At night the ground receives a blue ambient tint. Require visible green
  // crowns, rather than requiring a fifth of the entire frame to be daylight
  // green (which also counts the grass). Keep the geometry and colour checks.
  assert.equal(await f.locator('#light-mode').textContent(),label==='night'?'Noc':'Dzień');
  assert.equal(forest.left,'forest');assert.equal(forest.right,'forest');assert.ok(forest.height>=12&&forest.green>(label==='night'?.08:.20)&&forest.colors>80,JSON.stringify({label,forest}));
  await page.screenshot({path:'/tmp/trenerki-forest-reported-'+label+'.png'});
  // Deliberately focus the OUTER account toolbar, without clicking the iframe.
  await page.locator('#host-save').click();await page.keyboard.down('ArrowUp');
  await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>0,{},{timeout:10000});
  await f.locator('#map').evaluate(()=>{const end=performance.now()+1150;while(performance.now()<end){}});
  await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#speed').textContent)>0);
  await page.keyboard.down('ArrowLeft');await page.waitForTimeout(250);await page.keyboard.up('ArrowLeft');await page.keyboard.up('ArrowUp');
  await page.keyboard.down('KeyB');await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#speed').textContent==='0');await page.keyboard.up('KeyB');
  await page.locator('#host-save').click();await page.waitForFunction(()=>(window.lastSave?.game?.dist||0)>0);const first=await page.evaluate(()=>window.lastSave.game.dist);assert.ok(first>0);
  await page.keyboard.down('KeyW');await page.keyboard.down('KeyD');await page.waitForTimeout(250);await page.keyboard.up('KeyD');await page.keyboard.up('KeyW');await page.locator('#host-save').click();
  await page.waitForFunction(old=>(window.lastSave?.game?.dist||0)>old,first);
  // W+D can leave the car coasting. Establish a stopped starting point before
  // measuring input isolation, and observe the bridge as well as the HUD.
  await page.keyboard.down('KeyB');
  await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#speed').textContent==='0');
  await page.keyboard.up('KeyB');
  // postMessage delivery is asynchronous. Drain previously sent brake
  // messages with a same-source FIFO barrier before observing typing.
  await f.locator('#map').evaluate(()=>{
   window.typingRelays=[];window.typingObservation=false;
   window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==parent)return;
    if(event.data?.type==='qa-typing-barrier'){window.typingObservation=true;return;}
    if(event.data?.type==='qa-typing-end'){window.typingObservationDone=true;return;}
    if(window.typingObservation&&event.data?.type==='trenerki-driving-key'&&event.data.action==='down')window.typingRelays.push(event.data.code);
   });
  });
  await page.locator('#host-text').focus();
  await page.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({type:'qa-typing-barrier'},location.origin));
  await page.waitForFunction(()=>document.querySelector('iframe').contentWindow.typingObservation===true);
  await page.keyboard.type('wasd');await page.keyboard.press('ArrowUp');
  assert.equal(await page.locator('#host-text').inputValue(),'wasd');
  await page.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({type:'qa-typing-end'},location.origin));
  await page.waitForFunction(()=>document.querySelector('iframe').contentWindow.typingObservationDone===true);
  assert.deepEqual(await f.locator('#map').evaluate(()=>window.typingRelays),[],'typing must not send driving keys');
  assert.equal(await f.locator('#speed').textContent(),'0','typing does not drive');
  assert.deepEqual(errors,[]);console.log('PASS reported forest '+label+'; outer-toolbar arrows, W+D, brake and text-field isolation',JSON.stringify(forest));
  }catch(error){console.error('QA DIAGNOSTIC',JSON.stringify({label,errors,state:await page.evaluate(()=>({bridge:window.__qaBridge,ready:window.__qaReady,body:document.querySelector('iframe')?.contentDocument?.body?.innerText?.slice(-1600)}))}));await page.screenshot({path:'/tmp/trenerki-forest-reported-'+label+'-failure.png'});throw error;}finally{await context.close();}
 }
}finally{await browser.close();}
