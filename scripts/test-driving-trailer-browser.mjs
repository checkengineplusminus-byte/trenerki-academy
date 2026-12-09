import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:8787',browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 for(const width of [390,1280])for(const cat of ['B+E','C1+E','C+E','D1+E','D+E','T']){
  const context=await browser.newContext({viewport:{width,height:760},hasTouch:width<500,isMobile:width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  await page.route('**/academy/trailer-test',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;window.__qaSave=()=>save();window.__qaInput=()=>({t:g.t,running,held:[...held.values()],render:canvas.dataset.render,visible:!document.hidden,quiz:g.roadQuiz?.kind,accident:g.accident?.phase,police:!!E.policeHold(g),x:g.x,y:g.y,v:g.v});function save(){')}));
  await page.goto(base+'/academy/trailer-test');await page.locator('#road-quiz-0').click();// A category change is now correctly rejected if its longer body would
  // overlap a live actor. Wait for a clear real scene, without disabling collisions.
  const selectDeadline=Date.now()+25000;
  for(;;){
   await page.locator('#category').selectOption(cat);
   const selected=await page.evaluate(()=>window.__qaEngine.vehicle(window.__qaGame().index).cat);
   if(selected===cat)break;
   assert.ok(Date.now()<selectDeadline,'could not safely select category '+cat);
   await page.waitForFunction(cat=>{const E=window.__qaEngine,g=window.__qaGame(),index=E.R.vehicles.findIndex(v=>v.cat===cat),candidate={...g,index,trailerState:null};return !E.playerContacts(g,E.tramsNear(g,90),candidate).length;},cat,{timeout:Math.max(1,selectDeadline-Date.now()),polling:100});
  }
  await page.locator('#zoom').click();
  await page.locator('#map').click();
  // Test articulation after a full second of actual reverse/steer physics,
  // not a wall-clock sleep that may contain only one fixed step on a busy runner.
  // Keep a bounded wall deadline and fail if simulation or input stops; never
  // wait for the angle assertion itself to become true.
  await page.keyboard.down('ArrowDown');await page.keyboard.down('ArrowLeft');
  const start=await page.evaluate(()=>window.__qaInput()),wallStart=Date.now();
  assert.ok(start.running&&start.held.includes('reverse')&&start.held.includes('left'),'reverse/steer input accepted '+cat+' '+JSON.stringify(start));
  try{
   await page.waitForFunction(t=>{const q=window.__qaInput();return !q.running||!q.held.includes('reverse')||!q.held.includes('left')||q.t-t>=1-1e-7;},start.t,{timeout:4000,polling:50});
   const end=await page.evaluate(()=>window.__qaInput());
   assert.ok(end.running&&end.held.includes('reverse')&&end.held.includes('left')&&end.t-start.t>=1-1e-7,'reverse/steer sustained for 40 steps '+cat+' '+JSON.stringify({start,end,wallMs:Date.now()-wallStart}));
   console.log('TRAILER INPUT WINDOW '+JSON.stringify({cat,width,simSeconds:end.t-start.t,wallMs:Date.now()-wallStart,render:end.render,displacement:Math.hypot(end.x-start.x,end.y-start.y)}));
  }catch(error){
   console.error('TRAILER INPUT FAILURE '+JSON.stringify({cat,width,start,end:await page.evaluate(()=>window.__qaInput()),wallMs:Date.now()-wallStart}));throw error;
  }finally{await page.keyboard.up('ArrowLeft');await page.keyboard.up('ArrowDown');}
  await page.keyboard.down('Space');await page.waitForTimeout(350);await page.keyboard.up('Space');
  const turn=await page.evaluate(()=>{const g=window.__qaGame(),E=window.__qaEngine;return {angle:g.trailerState?.angle,heading:g.a,delta:g.trailerState?Math.abs(E.ang(g.a-g.trailerState.angle)):0,index:g.index,parts:E.playerBodies(g),damage:g.wheelDamage};});
  assert.ok(turn.delta>.02,'reverse has independent trailer angle '+cat+' '+JSON.stringify(turn));assert.equal(turn.parts.length,2);
  await page.screenshot({path:'/tmp/driving-trailer-'+cat.replace('+','-')+'-'+width+'.png'});
  const stored=await page.evaluate(()=>{window.__qaSave();return JSON.parse(localStorage.getItem("trenerki-world-3")).game.trailerState;});await page.reload();
  const saved=await page.evaluate(()=>{const g=window.__qaGame();return {a:g.trailerState?.angle,index:g.index};});assert.ok(Math.abs(saved.a-stored.angle)<1e-8,'saved hitch angle survives reload '+JSON.stringify({saved,stored,turn}));assert.equal(saved.index,turn.index);
  assert.deepEqual(errors,[],cat);console.log('PASS articulated UI:',JSON.stringify({cat,width,reverseDegrees:Math.round(turn.delta*180/Math.PI),saved:true}));await context.close();
 }
}finally{await browser.close();}
