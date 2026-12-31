// Same-origin sandbox. Exercise live controls and storage with only the
// animation loop replaced by deterministic movement to the gate.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import X from "../public/academy/driving-practical-exam.js";
const host=process.env.DRIVING_TEST_HOST||"http://127.0.0.1:8787";
const url=host+"/academy/driving-world.html";
const fixture=`window.__gateTest={
 enter(cat,serial){
  const i=E.R.vehicles.findIndex(v=>v.cat===cat);
  g=E.fresh(i);const p=E.practicePadFor(i);
  Object.assign(g,{x:p.cx,y:p.y+9,a:Math.PI/2,v:3,inspectionVisit:serial-1});
  syncCategory(i);if(!E.roadQuizTick(g,.025,()=>.2))throw Error("No gate");
  hud();save();
 },
 index:()=>g.practiceExam?.index,
 state:()=>g.practiceExam?.inspection,
 licence:()=>{g.licences.B={status:"licensed",testVersion:1,penaltyBaseline:0,routeId:"KA-001",awardedAt:0};hud();}
};`;
const source=readFileSync("public/academy/driving-world.html","utf8")
 .replaceAll("requestAnimationFrame(frame)","void 0")
 .replace(" function practicalLoad(",fixture+"\n function practicalLoad(");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const phone of [true,false]){
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:740},hasTouch:phone,isMobile:phone});
  page.setDefaultTimeout(120000);
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:source}));
  await page.goto(url,{waitUntil:"commit"});
  await page.waitForFunction(()=>!!window.__gateTest);
  const tap=(selector,options={})=>phone?page.locator(selector).tap(options):page.locator(selector).click(options);
  await tap("#road-quiz-0");
  const get=()=>page.evaluate(()=>window.__gateTest.state());
  const target="#yard-schematic svg";
  const hit=async(wrong=false,key=false)=>{
   const prompt=await page.locator("#yard-prompt").textContent(),q=X.questions.find(i=>i.prompt===prompt);
   assert.ok(q,prompt);
   const b=await page.locator(target).boundingBox();
   assert.ok(b&&b.width>220&&b.x>=0&&b.y>=0);
   const [x,y,w,h]=q.mate||q.rect;
   if(key){
    const idx=X.questions.filter(i=>i.scene===q.scene).flatMap(i=>i.mate?[i,i]:[i]).indexOf(q);
    const el=page.locator("#yard-schematic button").nth(idx);
    await el.focus();await page.keyboard.press("Enter");
   }else await tap(target,{position:wrong?{x:5,y:5}:{x:(x+w/2)*b.width,y:(y+h/2)*b.height}});
   assert.equal((await get()).hit,!wrong);
   assert.equal(await page.locator("#yard-next").isVisible(),!wrong);
   if(!wrong)assert.ok(await page.locator("#yard-next").evaluate(node=>{
    const b=node.getBoundingClientRect();
    return node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
   }),"pedals must not cover the Next button in landscape");
   assert.ok(await page.locator("#yard-schematic [data-answer=true]").count());
  };
  for(const [i,cat] of ["B","A"].entries()){
   if(i&&phone)await page.setViewportSize({width:844,height:390});
   await page.evaluate(([cat,n])=>window.__gateTest.enter(cat,n),[cat,i]);
   assert.ok(await page.locator("#yard-inspection").isVisible());
   assert.equal(await page.locator("#road-quiz-0").isVisible(),false);
   assert.ok(await page.locator('[data-key="gas"]').isDisabled());
   assert.equal((await get()).ids[0],i?"bike-throttle":"washer");
   if(process.env.YARD_QA)await page.locator("#road-quiz").screenshot({path:process.env.YARD_QA+"-"+cat+"-"+(phone?"mobile":"pc")+".png"});
   await hit(true);
   if(!i&&phone){
    const before=await get();await page.reload({waitUntil:"commit"});
    await page.waitForFunction(()=>!!window.__gateTest);
    assert.deepEqual(await get(),before);
   }
   await hit(false,!phone);
   if(process.env.YARD_QA)await page.locator("#road-quiz").screenshot({path:process.env.YARD_QA+"-"+cat+"-"+(phone?"mobile":"pc")+"-ok.png"});
   await tap("#yard-next");
   assert.equal((await get()).step,1);
   await hit();
   assert.match(await page.locator("#yard-reason").textContent(),/1\/2/);
   await tap("#yard-next");
   await page.locator("#yard-inspection").waitFor({state:"hidden"});
   for(let j=0;j<5;j++){
    assert.equal(await page.evaluate(()=>window.__gateTest.index()),j);
    await tap("#road-quiz-0");
   }
   assert.ok(await page.locator('[data-key="gas"]').isEnabled());
   assert.equal(await page.locator("#road-quiz").isVisible(),false);
   if(!i)await page.evaluate(()=>window.__gateTest.licence());
   await tap("#yard-replay");
   for(let j=0;j<2;j++){await hit();await tap("#yard-next");}
   assert.equal(await page.locator("#road-quiz").isVisible(),false);
   assert.ok(await page.locator('[data-key="gas"]').isEnabled());
   console.log("PASS",phone?"touch":"mouse + keyboard",cat,"inspection, hint, scored theory, voluntary repeat");
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
