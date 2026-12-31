// Muting the speakers must leave the in-world action available on a phone.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url=(process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787')+'/academy/driving-world.html';
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const src=html.replaceAll('requestAnimationFrame(frame)','void 0').replace(' function practicalLoad(',`
 window.__hornTest={
  seed(){
   const r=E.roads.find(r=>!r.oneway&&!r.urban&&r.len>500&&r.width>=9&&E.passZone(r,1,150));
   g=E.fresh(E.defaultVehicle);
   const n={id:"waiting",kind:"car",road:r.id,dir:1,d:150,wait:0,v:0};
   Object.assign(g,E.lane(r,1,140),{a:r.a,t:70,worldT:70,v:0,roadQuiz:null,traffic:[n]});
   clearInterpolation();hud();seatHud(false);
  },
  result(){return [soundOn,!!g.traffic[0].hazardLights,g.traffic[0].hornResponse?.at]}
 };
 function practicalLoad(`);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--disable-webgl']});
try{
 for(const mobile of [true,false]){
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>localStorage.setItem('driving-sound','off'));
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:src}));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('#road-quiz-0').click();
  for(const [width,height] of mobile?[[390,844],[844,390],[320,568],[568,320],[412,915],[768,1024],[1024,768]]:[[1280,720],[1366,768],[1920,1080]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>window.__hornTest.seed());
   const btn=page.locator('#horn');
   await btn.waitFor({state:'visible'});
   assert.ok(await btn.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),'horn covered at '+width);
   if(mobile)await btn.tap();else await page.keyboard.press('KeyK');
   assert.deepEqual(await page.evaluate(()=>window.__hornTest.result()),[false,true,70]);
   console.log('PASS',width,height,mobile?'touch':'keyboard','muted horn');
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
