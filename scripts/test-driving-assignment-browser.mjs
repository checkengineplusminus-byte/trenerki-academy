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
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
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
  assert.match(await page.locator('#mission-step-hint').textContent(),/Przychodnia|Punkt trasy/);
  assert.equal(await page.locator('#mission-interact').isVisible(),false);
  await page.reload();await page.locator('#map-state').waitFor({state:'hidden'});await press('road-quiz-0');
  assert.match(await page.locator('#mission-step-hint').textContent(),/Etap 2\/2.*(Przychodnia|Punkt trasy)/);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  assert.equal(saved.game.mission.stage,1);
  // Reproduce the logged GPS distances for this test account. The
  // browser handles real UI, saving/restoring, the handoff and the quiz.
  const g=saved.game;
  for(let i=0;i<3;i++){
   const t=g.mission.target,r=E.roads[t.road],route=E.gpsPlan(E.locate(g.x,g.y,g.a),t,index);
   assert.ok(route&&route.meters>0);const end=route.legs.at(-1);
   E.F.advance(g,route.meters);
   Object.assign(g,E.lane(r,end.dir,end.dir===1?t.u:r.len-t.u),{a:E.direct(r,end.dir).a});
   if(!t.via)break;
   assert.equal(E.missionInteract(g),false);
   const loc=E.locate(g.x,g.y,g.a);
   E.missionObserve(g,loc,loc,.05);
   assert.ok(E.missionPlan(g));assert.notEqual(g.mission.target.road,t.road);
  }
  assert.match(g.mission.target.label,/Przychodnia/);
  assert.equal(E.missionDistance(g).remaining,0);
  await page.addInitScript(s=>localStorage.setItem('trenerki-world-3',JSON.stringify(s)),saved);
  await page.reload();await press('road-quiz-0');await press('mission-interact');
  assert.match(await page.locator('#mission-question').textContent(),/przychodni|dostawę/i);
  const bankBefore=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')).bank);
  await press(['mission-a','mission-b','mission-c'][E.missionQuestion({...g,mission:{...g.mission,phase:'quiz'}}).correct]);
  assert.match(await page.locator('#mission-select option').textContent(),/7\. Szkolny poranek/);
  const completed=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  assert.ok(completed.game.missionCompleted[cat].includes(6));assert.equal(completed.bank-bankBefore,6);assert.deepEqual(errors,[]);
  console.log('PASS '+(mobile?'touch':'desktop')+' mission menu, GPS pickup, delivery checkpoint restore, quiz, reward and mission 7 unlock.');
  await ctx.close();
 }
}finally{await browser.close();}
