// Disposable local storage and same-origin assets only, never an account.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import exam from '../public/academy/driving-practical-exam.js';
import {readFileSync} from 'node:fs';
const host=process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787';
// Disable only the game draw loop in this isolated UI/save test; retain native
// browser animation frames for accessibility and actual pointer actionability.
const source=readFileSync('public/academy/driving-world.html','utf8').replaceAll('requestAnimationFrame(frame)','void 0');
const bridge=`window.__examBrowserFixture={licence:cat=>E.drivingLicence(g,cat),forcePass(){const a=practicalExamSession,s=a.state;Object.assign(s,{phase:'passed',timeMet:true,technicalPassed:s.questions.slice(),yardDone:s.yardTasks.slice()});practicalExamObserve();practicalExamRender();},revoke(){g.legalPoints=(g.legalPoints||0)+24;E.hasDrivingLicence(g);save();}};`; 
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 for(const width of [390,1280]){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:760},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.setDefaultTimeout(60000);

  page.on('pageerror',err=>errors.push(err.message));page.on('dialog',dialog=>dialog.accept());
  await page.route(host+'/academy/driving-world.html',route=>route.fulfill({contentType:'text/html',body:source.replace(' function practicalLoad(',bridge+'\n function practicalLoad(')}));
  await page.goto(host+'/academy/driving-world.html',{waitUntil:'commit',timeout:60000});
  await page.waitForFunction(()=>!!window.__examBrowserFixture,null,{timeout:120000});
  const tap=async target=>{const control=typeof target==='string'?page.locator(target):target;return mobile?control.tap():control.click();};
  await tap('#road-quiz-0');
  const checkpoint=()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem("trenerki-world-3"));return {x:s.game.x,y:s.game.y,a:s.game.a,vehicle:s.vehicle,dist:s.game.dist,bank:s.bank,fuel:s.game.fuel,geometry:s.geometryRevision};});
  const original=await checkpoint();
  for(const cat of (process.env.EXAM_TEST_CATEGORIES?process.env.EXAM_TEST_CATEGORIES.split(","):Object.keys(exam.MINUTES))){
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
   assert.deepEqual(await checkpoint(),original,'no exam attempt overwrites the normal save');
   assert.equal(await page.locator('#map-toggle').isDisabled(),true);
   assert.equal(await page.locator('[data-key="gas"]').isEnabled(),true);
   await tap('#practical-exam-toggle');
   await page.locator('#practical-exam-hud').waitFor({state:'hidden'});
   assert.deepEqual(await checkpoint(),original,'restores journey '+cat);
   assert.deepEqual(errors,[]);
   console.log('EXAM UI PASS',width,cat);
  }
  // Browser fixture supplies a model-verified pass to test the save bridge and
  // reload behavior; this is not a real-time forty-minute driving claim.
  await tap('#practical-exam-toggle');await page.locator('#practical-exam-category').selectOption('B');await tap('#practical-exam-start');await page.locator('#practical-exam-visual svg').waitFor({state:'visible'});
  await page.evaluate(()=>window.__examBrowserFixture.forcePass());
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')).game.licences.B.status),'licensed','pass saved before leaving exam');
  await tap('#practical-exam-close');await page.reload({waitUntil:'commit'});await page.waitForFunction(()=>!!window.__examBrowserFixture,null,{timeout:120000});await page.locator('#practical-exam-toggle').waitFor({state:'visible'});
  assert.equal((await page.evaluate(()=>window.__examBrowserFixture.licence('B'))).status,'licensed');
  assert.equal(await page.locator('#road-quiz').isVisible(),false,'no repeated automatic quiz after licence reload');
  const after=await checkpoint();assert.deepEqual(after,original,'licence does not move/reset the original journey');
  await page.evaluate(()=>window.__examBrowserFixture.revoke());await page.reload({waitUntil:'commit'});await page.waitForFunction(()=>!!window.__examBrowserFixture,null,{timeout:120000});await page.locator('#road-quiz-0').waitFor({state:'visible'});
  assert.equal((await page.evaluate(()=>window.__examBrowserFixture.licence('B'))).status,'revoked','revocation survives reload');
  assert.deepEqual(errors,[]);console.log('LICENCE SAVE / RELOAD / REVOCATION PASS',width);
  await page.close();
 }
}finally{await browser.close();}
