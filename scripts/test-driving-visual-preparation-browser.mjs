import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const base=process.argv[2]||'http://127.0.0.1:8787';
const html=fs.readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;window.__qaPreparationImage=preparationImage;window.__qaQuizHud=roadQuizHud;window.__qaClearPose=()=>{cameraState=null;clearInterpolation();};function save(){');
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 for(const viewport of [{width:390,height:500},{width:1280,height:800}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));await page.route('**/academy/visual-preparation-test',route=>route.fulfill({contentType:'text/html',body:html}));
  await page.goto(base+'/academy/visual-preparation-test');await page.locator('#preparation-image').waitFor({state:'visible'});
  const seen=new Set();
  for(let i=0;i<32;i++){
   await page.evaluate(i=>{const E=window.__qaEngine,g=window.__qaGame();g.roadQuiz=null;g.roadQuiz={kind:'start',id:E.roadQuizBank.length-E.preparationLessons.length+i,order:[0,1,2]};window.__qaQuizHud();},i);
   // Require the selected question's actual photograph, not a stale
   // image from the preceding question. Do not swallow decoding failures.
   const photo=await page.evaluate(()=>{const E=window.__qaEngine,g=window.__qaGame(),q=E.roadQuizQuestion(g);return {id:q.lesson.art,src:new URL(window.__qaPreparationImage(q.lesson),location.href).href};});
   try{
    await page.waitForFunction(src=>{const img=document.getElementById('preparation-image');return img.src===src&&img.complete&&img.naturalWidth>0;},photo.src,{timeout:15000});
    await page.locator('#preparation-image').evaluate(img=>img.decode());
   }catch(error){
    const actual=await page.locator('#preparation-image').evaluate(img=>({src:img.src,complete:img.complete,w:img.naturalWidth,h:img.naturalHeight})).catch(()=>null);
    throw Error('Photograph decoding failed at question '+i+' '+photo.id+' expected '+photo.src+' actual '+JSON.stringify(actual),{cause:error});
   }
   const data=await page.locator('#preparation-image').evaluate(img=>({src:img.src,w:img.naturalWidth,h:img.naturalHeight,alt:img.alt}));
   assert.ok(data.w>0&&data.h>0&&data.alt.length>20);assert.ok(data.src.endsWith(".webp"),"real photograph instead of SVG illustration");seen.add(data.src);
   await page.locator('#preparation-tutorial summary').click();assert.equal(await page.locator('#preparation-steps li').count(),3);
   assert.ok(await page.locator('#preparation-steps').isVisible());
   if(i===0||i===6||i===20)await page.screenshot({path:`/tmp/driving-preparation-${viewport.width}-${i}.png`});
   await page.locator('#road-quiz-0').click();assert.equal(await page.locator('#road-quiz').isVisible(),false);
  }
  assert.ok(seen.size>=15,"varied actual photographs across the theory curriculum");
  const variants=await page.evaluate(()=>window.__qaEngine.R.vehicles.map((v,index)=>({index,type:v.type,cat:v.cat,model:v.model})));
  for(const [i,v] of variants.entries()){
   await page.evaluate(index=>{const E=window.__qaEngine,g=window.__qaGame(),fresh=E.fresh(index);Object.assign(g,fresh,{roadQuiz:null});E.restoreTrailer(g,null);window.__qaClearPose();window.__qaQuizHud();},v.index);
   if(i===0){for(let k=0;k<3;k++)await page.locator('#zoom').click();}
   await page.waitForTimeout(80);
   if(['B','B+E','C','D','T','A'].includes(v.cat)&&!v.model)await page.screenshot({path:`/tmp/driving-vehicle-${viewport.width}-${v.cat.replace('+','plus')}.png`});
  }
  await page.locator("#settings-toggle").click();await page.locator("#theory-toggle").click();assert.ok(await page.locator("#theory-panel").isVisible());await page.frameLocator("#theory-frame").locator("#lesson-title").waitFor();const before=await page.evaluate(()=>window.__qaGame().dist);await page.keyboard.press("ArrowUp");assert.equal(await page.evaluate(()=>window.__qaGame().dist),before,"theory view blocks driving controls");await page.locator("#theory-close").click();assert.equal(await page.locator("#theory-panel").isVisible(),false);
  assert.deepEqual(errors,[]);console.log(`PASS ${viewport.width}px: 32 theory questions with decoded photographs, accessible 3-step tutorials, scoring UI and ${variants.length} vehicle variants`);
  await context.close();
 }
}finally{await browser.close();}
