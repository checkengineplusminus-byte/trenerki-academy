// Start from isolated journey checkpoints. No account, contacts or wallet are used.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import worldEngine from "../public/academy/driving-world-engine.js";
import player from "../public/academy/driving-player.js";
const E=worldEngine({population:false}),P=player.create(E);
const url=process.argv[2]||"http://127.0.0.1:8787/academy/driving-world.html";
const game=()=>Object.assign(E.fresh(),{missionCompleted:{B:Array.from({length:15},(_,i)=>i+1)}});
const snapshot=g=>({version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,bank:g.bank,vehicle:g.index,game:g});
const checkpoint=game();
assert.ok(E.startMission(checkpoint,16));
checkpoint.mission.stage=1;
checkpoint.dist=16025;
const route=E.missionPlan(checkpoint),target=route.target,end=route.legs.at(-1),r=E.roads[target.road];
Object.assign(checkpoint,E.lane(r,end.dir,end.dir===1?target.u:r.len-target.u),{a:E.direct(r,end.dir).a});
assert.ok(P.exit(checkpoint).ok);
const point=E.missionMarker(checkpoint);assert.ok(point?.foot);
for(let i=0;i<80;i++){
 const p=checkpoint.playerAvatar,dx=point.x-p.x,dy=point.y-p.y;
 if(Math.hypot(dx,dy)<.3)break;
 P.step(checkpoint,{moveX:dx,moveY:dy,run:false},.05);
}
assert.equal(E.missionCanInteract(checkpoint),true,"walk to the recipient");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const [width,height,touch] of [[390,844,true],[1280,800,false],[844,390,true]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,ignoreHTTPSErrors:true});
  const p=await context.newPage(),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.text().includes("Driving 3D render failed"))errors.push(m.text());});
  const button=id=>p.locator("#"+id);
  const click=id=>touch?button(id).tap():button(id).click();
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("trenerki-world-3")));
  const snap=async label=>{if(process.env.DRIVE_REVIEW)await p.screenshot({path:process.env.DRIVE_REVIEW+"/"+label+width+".png"});};
  await p.addInitScript(s=>{if(!localStorage.getItem("trenerki-world-3"))localStorage.setItem("trenerki-world-3",JSON.stringify(s))},snapshot(game()));
  await p.goto(url);await click("road-quiz-0");await click("missions-toggle");
  assert.match(await button("mission-count").innerText(),/15\s*\//);
  assert.match(await button("mission-title").innerText(),/Klucz/);
  assert.equal(await p.locator("#mission-itinerary li").count(),2);
  assert.equal(await p.locator("#mission-select option").count(),1);
  await snap("brief");
  await click("mission-start");await button("mission-km").waitFor({state:"visible"});
  assert.match(await button("mission-km").innerText(),/16 km/);await snap("gps");
  await click("missions-toggle");await click("mission-pause");
  assert.equal((await saved()).game.mission.paused,true);
  await p.reload();await click("road-quiz-0");await click("missions-toggle");
  assert.match(await button("mission-start").innerText(),/Wznów/);await click("mission-start");
  assert.ok(!(await saved()).game.mission.paused);
  await click("seat-toggle");await click("world-actions");await click("drive-life-wardrobe");
  await p.locator("#closet-list button").nth(3).click();await snap("closet");
  await click("closet-save");assert.equal((await saved()).game.outfit,3);
  await p.reload();await p.waitForFunction(()=>document.querySelector("#map").dataset.onFoot==="true");
  await click("world-actions");await click("drive-life-wardrobe");
  assert.equal(await button("closet-model").getAttribute("data-outfit"),"3");await click("closet-close");
  await p.addInitScript(s=>localStorage.setItem("trenerki-world-3",JSON.stringify(s)),snapshot(checkpoint));
  await p.reload();await button("mission-interact").waitFor({state:"visible",timeout:20000});
  await snap("foot");assert.match(await button("mission-interact").innerText(),/klucz/);
  await click("mission-interact");await button("mission-question").waitFor({state:"visible"});
  const q=E.missionQuestion((await saved()).game);assert.ok(q);await snap("quiz");
  await click(["mission-a","mission-b","mission-c"][q.correct]);await snap("won");
  const won=await saved();assert.equal(won.bank,checkpoint.bank+16);
  assert.ok(won.game.missionCompleted.B.includes(16));
  assert.match(await button("mission-title").innerText(),/Ślad/);
  assert.equal(won.game.playerAvatar.outside,true);
  assert.deepEqual(errors,[]);
  console.log("PASS",width,"M16, pause, reload, clothes, walking, handoff, quiz, +16, M17");
  await context.close();
 }
}finally{await browser.close()}
