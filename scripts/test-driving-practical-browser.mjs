// Disposable local storage and same-origin assets only, never an account.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import exam from '../public/academy/driving-practical-exam.js';
const browser=await chromium.launch();
try{
 for(const width of [390,1280]){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:760},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',err=>errors.push(err.message));page.on('dialog',dialog=>dialog.accept());
  await page.goto('http://127.0.0.1:8787/academy/driving-world.html?examBeta=1',{timeout:60000});
  const tap=async target=>{const control=typeof target==='string'?page.locator(target):target;return mobile?control.tap():control.click();};
  await tap('#road-quiz-0');
  const checkpoint=()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem("trenerki-world-3"));return {x:s.game.x,y:s.game.y,a:s.game.a,vehicle:s.vehicle,dist:s.game.dist,bank:s.bank,fuel:s.game.fuel,geometry:s.geometryRevision};});
  const original=await checkpoint();
  for(const cat of Object.keys(exam.MINUTES)){
   await tap('#practical-exam-toggle');
   await page.locator('#practical-exam-category').selectOption(cat);
   await tap('#practical-exam-start');
   await page.locator('#practical-exam-visual svg').waitFor({state:'visible'});
   for(let i=0;i<2;i++){
    const prompt=await page.locator('#practical-exam-instruction').innerText();
    const q=exam.questions.find(item=>item.prompt===prompt);assert.ok(q,prompt);
    const svg=page.locator('#practical-exam-visual svg');await svg.scrollIntoViewIfNeeded();
    const b=await svg.boundingBox(),[x,y,w,h]=q.rect;
    const pos={x:b.width*(x+w/2),y:b.height*(y+h/2)};
    if(mobile)await svg.tap({position:pos});else await svg.click({position:pos});
   }
   const boxes=page.locator('#practical-exam-checks input');assert.equal(await boxes.count(),exam.readinessItems(cat).length);
   await tap('#practical-exam-ready');
   assert.ok(await page.locator('#practical-exam-panel').isVisible(),'cannot skip readiness');
   for(const b of await boxes.all())await b.check();
   await tap('#practical-exam-ready');
   await page.locator('#practical-exam-hud').waitFor({state:'visible'});
   assert.match(await page.locator('#practical-exam-clock').innerText(),/plac/);
   assert.deepEqual(await checkpoint(),original,'no beta data in normal save');
   assert.equal(await page.locator('#map-toggle').isDisabled(),true);
   assert.equal(await page.locator('[data-key="gas"]').isEnabled(),true);
   await tap('#practical-exam-toggle');
   await page.locator('#practical-exam-hud').waitFor({state:'hidden'});
   assert.deepEqual(await checkpoint(),original,'restores journey '+cat);
   assert.deepEqual(errors,[]);
   console.log('EXAM UI PASS',width,cat);
  }
  await page.close();
 }
}finally{await browser.close();}
