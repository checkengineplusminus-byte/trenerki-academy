import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
const url=process.argv[2]||'http://127.0.0.1:8787/academy/driving-world.html';
const E=worldEngine({population:false}),index=E.defaultVehicle,cat=E.vehicle(index).cat;
const initial=E.fresh(index);initial.missionCompleted={[cat]:[1,2,3,4,5]};
const probe=structuredClone(initial);E.startMission(probe,6);
const route=E.missionPlan(probe),target=route.target,road=E.roads[target.road],dir=route.legs.at(-1).dir;
Object.assign(initial,E.lane(road,dir,dir===1?target.u:road.len-target.u),{a:E.direct(road,dir).a});
const snapshot={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:index,game:initial,bank:0};
const browser=await chromium.launch();
try{
 for(const mobile of [false,true]){
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:740}:{width:1180,height:780},hasTouch:mobile,isMobile:mobile});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(s=>{if(!localStorage.getItem('trenerki-world-3'))localStorage.setItem('trenerki-world-3',JSON.stringify(s));},snapshot);
  await page.goto(url);
  const press=async id=>{const el=page.locator('#'+id);await (mobile?el.tap():el.click());};
  await press('road-quiz-0');await press('missions-toggle');
  assert.match(await page.locator('#mission-select option').textContent(),/6\. Przesyłka do przychodni/);
  await press('mission-start');
  await page.locator('#mission-interact').waitFor({state:'visible'});assert.equal(await page.locator('#mission-interact').textContent(),'Odbierz kopertę');
  await press('mission-interact');await page.waitForFunction(()=>document.querySelector('#mission-step-hint').textContent.includes('Etap 2/2'));
  assert.match(await page.locator('#mission-step-hint').textContent(),/Przychodnia/);
  assert.equal(await page.locator('#mission-interact').isVisible(),false);
  await page.reload();await page.locator('#map-state').waitFor({state:'hidden'});await press('road-quiz-0');
  assert.match(await page.locator('#mission-step-hint').textContent(),/Etap 2\/2.*Przychodnia/);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  assert.equal(saved.game.mission.stage,1);
  // Resume a parked checkpoint at the clinic and exercise the real handoff, quiz and unlock.
  const t=saved.game.mission.target,r=E.roads[t.road],end=E.gpsPlan(E.locate(saved.game.x,saved.game.y,saved.game.a),t,index).legs.at(-1);
  Object.assign(saved.game,E.lane(r,end.dir,end.dir===1?t.u:r.len-t.u),{a:E.direct(r,end.dir).a});
  await page.addInitScript(s=>localStorage.setItem('trenerki-world-3',JSON.stringify(s)),saved);
  await page.reload();await press('road-quiz-0');await press('mission-interact');
  assert.match(await page.locator('#mission-question').textContent(),/doręczenie koperty/);
  const bankBefore=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')).bank);
  await press('mission-b');
  assert.match(await page.locator('#mission-select option').textContent(),/7\. Szkolny poranek/);
  const completed=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  assert.ok(completed.game.missionCompleted[cat].includes(6));assert.equal(completed.bank-bankBefore,6);assert.deepEqual(errors,[]);
  console.log('PASS '+(mobile?'touch':'desktop')+' mission menu, GPS pickup, delivery checkpoint restore, quiz, reward and mission 7 unlock.');
  await ctx.close();
 }
}finally{await browser.close();}
