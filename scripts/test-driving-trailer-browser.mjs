import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:8787',browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 for(const width of [390,1280])for(const cat of ['B+E','C1+E','C+E','D1+E','D+E','T']){
  const context=await browser.newContext({viewport:{width,height:760},hasTouch:width<500,isMobile:width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  await page.route('**/academy/trailer-test',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;window.__qaSave=()=>save();function save(){')}));
  await page.goto(base+'/academy/trailer-test');await page.locator('#road-quiz-0').click();await page.locator('#category').selectOption(cat);await page.locator('#zoom').click();
  await page.locator('#map').click();
  await page.keyboard.down('ArrowDown');await page.keyboard.down('ArrowLeft');await page.waitForTimeout(1000);await page.keyboard.up('ArrowLeft');await page.keyboard.up('ArrowDown');await page.keyboard.down('Space');await page.waitForTimeout(350);await page.keyboard.up('Space');
  const turn=await page.evaluate(()=>{const g=window.__qaGame(),E=window.__qaEngine;return {angle:g.trailerState?.angle,heading:g.a,delta:g.trailerState?Math.abs(E.ang(g.a-g.trailerState.angle)):0,index:g.index,parts:E.playerBodies(g),damage:g.wheelDamage};});
  assert.ok(turn.delta>.02,'reverse has independent trailer angle '+cat+' '+JSON.stringify(turn));assert.equal(turn.parts.length,2);
  await page.screenshot({path:'/tmp/driving-trailer-'+cat.replace('+','-')+'-'+width+'.png'});
  const stored=await page.evaluate(()=>{window.__qaSave();return JSON.parse(localStorage.getItem("trenerki-world-3")).game.trailerState;});await page.reload();
  const saved=await page.evaluate(()=>{const g=window.__qaGame();return {a:g.trailerState?.angle,index:g.index};});assert.ok(Math.abs(saved.a-stored.angle)<1e-8,'saved hitch angle survives reload '+JSON.stringify({saved,stored,turn}));assert.equal(saved.index,turn.index);
  assert.deepEqual(errors,[],cat);console.log('PASS articulated UI:',JSON.stringify({cat,width,reverseDegrees:Math.round(turn.delta*180/Math.PI),saved:true}));await context.close();
 }
}finally{await browser.close();}
