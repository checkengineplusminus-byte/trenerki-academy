import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';

const url=process.argv[2]||'http://127.0.0.1:8787/academy/driving-world.html';
const E=worldEngine({population:false});
const townSign=E.signs.find(s=>!s.visualOnly&&s.r.name==='Obwodnica Owidz'&&s.code==='E-18a'&&s.dir===-1);
const r=townSign.r,dir=townSign.dir;
const signs=E.signsAhead({r,dir,u:r.len},r.len),town=signs.find(s=>s.code==='E-18a'),limit=signs[signs.indexOf(town)+1];
assert.ok(limit.code==='B-33'&&limit.along-town.along<8);
const game=E.fresh();
Object.assign(game,E.lane(r,dir,town.along-5),{a:E.direct(r,dir).a});
const checkpoint={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:game.index,game};
const browser=await chromium.launch();
try{
 for(const mobile of [false,true]){
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:700}:{width:1180,height:760},hasTouch:mobile,isMobile:mobile});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(s=>localStorage.setItem('trenerki-world-3',JSON.stringify(s)),checkpoint);
  await page.goto(url);
  await page.locator('#road-quiz-0').click();
  await page.evaluate(()=>{
   const card=document.querySelector('#sign-passed'),label=document.querySelector('#passed-sign-text'),icon=document.querySelector('#passed-sign-icon');
   window.signEvents=[];
   new MutationObserver(()=>{
    if(card.hidden){window.signEvents.push({hidden:true,t:performance.now()});return;}
    const pixels=icon.getContext('2d').getImageData(0,0,icon.width,icon.height).data;
    let red=0,green=0;
    for(let i=0;i<pixels.length;i+=4){
     if(pixels[i+3]<200)continue;
     if(pixels[i]>pixels[i+1]*1.5)red++;
     if(pixels[i+1]>pixels[i]*1.5)green++;
    }
    const image=icon.getBoundingClientRect(),text=label.getBoundingClientRect(),panel=card.getBoundingClientRect();
    const toast=document.querySelector('#road-quiz-result'),box=toast.getBoundingClientRect();
    const unobstructed=toast.hidden||box.right<=panel.left||box.left>=panel.right||box.bottom<=panel.top||box.top>=panel.bottom;
    window.signEvents.push({label:label.textContent,t:performance.now(),red,green,
     visible:unobstructed&&image.width>0&&text.width>0&&image.right<=text.left+1&&text.right<=innerWidth+1});
   }).observe(card,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
  });
  let touch;
  if(mobile){
   touch=await ctx.newCDPSession(page);
   const gas=await page.locator('[data-key="gas"]').boundingBox();
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2}]});
  }else await page.keyboard.down('ArrowUp');
  await page.waitForFunction(()=>window.signEvents.some(e=>e.label?.startsWith('B-33')),{},{timeout:18000});
  if(mobile)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  else await page.keyboard.up('ArrowUp');
  await page.locator('#sign-passed').waitFor({state:'hidden',timeout:6000});
  assert.ok(await page.locator('#sign-ahead').isVisible());
  const events=await page.evaluate(()=>window.signEvents);
  const first=events.find(e=>e.label?.startsWith('E-18a')),second=events.find(e=>e.label?.startsWith('B-33')),end=events.at(-1);
  assert.ok(first?.visible&&first.label.includes(town.value)&&first.green>100,JSON.stringify(events));
  assert.ok(second?.visible&&second.label.includes(limit.value+' km/h')&&second.red>100,JSON.stringify(events));
  assert.ok(second.t>first.t&&second.t-first.t<3000&&!events.some(e=>e.hidden&&e.t>=first.t&&e.t<second.t));
  assert.ok(end.hidden&&end.t-second.t>=2950&&end.t-second.t<3500,JSON.stringify(events));
  assert.deepEqual(errors,[]);
  console.log('PASS '+(mobile?'touch':'keyboard')+' drove past '+first.label+' and '+second.label+'; last icon visible '+Math.round(end.t-second.t)+' ms.');
  await ctx.close();
 }
}finally{await browser.close();}
