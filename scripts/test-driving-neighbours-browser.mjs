import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const host=process.argv[2]||process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787';
const url=host+'/academy/driving-world.html';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
// Only in this disposable browser context. Position the avatar at the meeting
// after testing the actual door controls. The road replay has its own suite.
const marker=' function practicalLoad(';
assert.equal(html.split(marker).length,2);
const fixture=`
 window.__meetingTest={
  step(){frame(last?last+100:1000);},
  state(){return [!!life.foot(),g.career.balance,g.career.active?.theme,shifts.inspect(g)?.ready];},
  approach(){
   const m=shifts.inspect(g)?.mark;if(!m||!life.foot())return false;
   Object.assign(g.playerAvatar,{x:m.x+1.6,y:m.y});hud();return shifts.inspect(g).ready;
  }
 };`;
const body=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(marker,fixture+marker);
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM||undefined});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];
page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
page.on('console',m=>{if(m.text().includes('Driving 3D render failed'))errors.push(m.text());});
const tap=sel=>page.locator(sel).tap({timeout:12500});
const step=()=>page.evaluate(()=>window.__meetingTest.step());
const state=()=>page.evaluate(()=>window.__meetingTest.state());
const shot=async name=>{if(process.env.DRIVING_QA_LAYOUT)await page.screenshot({path:process.env.DRIVING_QA_LAYOUT+'/'+name+'.png'});};
const fit=async()=>assert.ok(await page.locator('#mission-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
try{
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url,{waitUntil:'commit'});
 await page.waitForFunction(()=>!!window.__meetingTest,null,{timeout:120000});
 await tap('#start-kids');await tap('#road-quiz-0');await step();
 const before=await state();
 await tap('#missions-toggle');await fit();await shot('neighbour-board');
 assert.equal(await page.locator('.neighbour-card').count(),14);
 await tap('#neighbour-filter-near');assert.equal(await page.locator('.neighbour-card').count(),4);
 await tap('#neighbour-bike');await shot('neighbour-invite');await tap('#neighbour-reply-0');await step();
 assert.equal((await state())[2],'bike');assert.equal(await page.locator('#shift-interact').isVisible(),false);
 await tap('#seat-toggle');await step();await shot('neighbour-walk');
 assert.equal((await state())[0],true);
 assert.equal(await page.evaluate(()=>window.__meetingTest.approach()),true);
 await step();await shot('neighbour-meet');
 await tap('#shift-interact');await fit();await shot('neighbour-repair');
 await tap('[data-act="patch-2"]');assert.equal((await state())[1],before[1]);
 await tap('[data-act="patch-0"]');
 for(let i=0;i<3;i++)await tap('[data-act="pump"]');
 await shot('neighbour-done');await fit();
 assert.equal((await state())[1],before[1]+60);
 assert.match(await page.locator('#shift-body').innerText(),/Dzwonek z jaskółką/);
 await tap('#neighbour-album');assert.match(await page.locator('#shift-body').innerText(),/naprawiać/);
 await tap('#neighbour-filter-all');await tap('#neighbour-kitten');await tap('#neighbour-reply-0');
 if(await page.locator('#mission-panel').isHidden()){
  assert.ok(await page.evaluate(()=>window.__meetingTest.approach()));await tap('#shift-interact');
 }
 await tap('#neighbour-answer-0');assert.match(await page.locator('#shift-feedback').innerText(),/kolana/);
 await tap('#neighbour-answer-1');await tap('#neighbour-answer-0');assert.equal((await state())[1],before[1]+125);
 await tap('#shift-next');
 await tap('#shift-tab-city');assert.ok(await page.locator('#shift-bus').count());assert.ok(await page.locator('#shift-pizza').count());
 assert.equal(await page.locator('#shift-story').count(),0);
 assert.equal(await page.locator('#shift-tab-training').count(),0);
 assert.equal(await page.locator('#shift-tab-junior').count(),1);
 await tap('#mission-close');await tap('#wallet-open');await page.locator('#profile-wallet summary').tap();
 await tap('#profile-adults');await tap('#wallet-close');
 await tap('#missions-toggle');assert.equal(await page.locator('.neighbour-card').count(),14);
 assert.equal(await page.locator('#neighbour-bike').count(),0);assert.equal(await page.locator('#neighbour-tuning').count(),1);
 assert.match(await page.locator('#neighbour-filter-album').innerText(),/0.14/);
 await tap('#shift-tab-city');assert.equal(await page.locator('#shift-story').count(),1);
 await tap('#shift-tab-training');assert.ok(await page.locator('#mission-start').isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS: real phone board, nearby filter, on-foot interaction, bike repair, trust game, wrong guesses, album, payouts and return to work / training.');
} catch(e){
 console.error(await page.locator('#mission-panel').innerText({timeout:2000}).catch(()=>''),await state().catch(()=>[]));
 await shot('neighbour-error');throw e;
} finally{await browser.close();}
